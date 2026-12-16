const { prisma } = require('../../database/prisma');
const { AppError } = require('../../middleware/error.middleware');
const { calculateLineGst } = require('../gst/gst.service');
const { computeInvoiceRoundOff } = require('../../utils/money');
const { nextDocumentNumber } = require('../../utils/sequence');
const { recordAudit } = require('../audit/audit.service');
const { LEDGER_TYPES, PAYMENT_MODES, PRICE_MODES, SUPPLY_TYPES } = require('../../../../../shared/constants/pharmacy');

async function createSaleInvoice(payload, user) {
  const {
    customerId = null,
    patientName = null,
    doctorName = null,
    supplyType = SUPPLY_TYPES.INTRA_STATE,
    priceMode = PRICE_MODES.EXCLUSIVE,
    idempotencyKey = null,
    items,
    payments,
  } = payload;

  if (!items || items.length === 0) {
    throw new AppError('At least one item is required for billing', 400);
  }
  if (!payments || payments.length === 0) {
    throw new AppError('At least one payment entry is required', 400);
  }

  if (idempotencyKey) {
    const existing = await prisma.sale.findUnique({
      where: { idempotencyKey },
      include: {
        items: { include: { medicine: true, batch: true } },
        payments: true,
        customer: true,
      },
    });
    if (existing) {
      return existing;
    }
  }

  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const settings = await tx.shopSetting.findUnique({ where: { id: 1 } });
    const invoicePrefix = settings?.invoicePrefix || 'INV';

    // Validate customer if provided
    let customer = null;
    if (customerId) {
      customer = await tx.customer.findUnique({ where: { id: customerId } });
      if (!customer) throw new AppError('Customer not found', 404);
    }

    const preparedItems = [];
    let subtotalPaise = 0;
    let totalDiscountPaise = 0;
    let totalCgstPaise = 0;
    let totalSgstPaise = 0;
    let totalIgstPaise = 0;
    let rawTotalPaise = 0;

    for (const reqItem of items) {
      const medicine = await tx.medicine.findUnique({
        where: { id: reqItem.medicineId },
      });
      if (!medicine || !medicine.isActive) {
        throw new AppError(`Medicine ID ${reqItem.medicineId} not found or inactive`, 404);
      }

      // Allocate batch(es): explicit batchId or FEFO auto-allocation
      const allocations = [];
      if (reqItem.batchId) {
        const batch = await tx.medicineBatch.findUnique({
          where: { id: reqItem.batchId },
        });
        if (!batch || batch.medicineId !== medicine.id) {
          throw new AppError(`Batch ${reqItem.batchId} not found for ${medicine.name}`, 404);
        }
        if (batch.isBlocked) {
          throw new AppError(`Batch ${batch.batchNo} of ${medicine.name} is blocked`, 400);
        }
        if (new Date(batch.expiryDate) <= now) {
          throw new AppError(`Batch ${batch.batchNo} of ${medicine.name} is expired and cannot be sold`, 400);
        }
        if (batch.stockQty < reqItem.quantity) {
          throw new AppError(
            `Insufficient stock in batch ${batch.batchNo} of ${medicine.name} (Available: ${batch.stockQty})`,
            400
          );
        }
        allocations.push({ batch, qty: reqItem.quantity });
      } else {
        // FEFO: earliest expiry first
        const eligibleBatches = await tx.medicineBatch.findMany({
          where: {
            medicineId: medicine.id,
            isBlocked: false,
            expiryDate: { gt: now },
            stockQty: { gt: 0 },
          },
          orderBy: { expiryDate: 'asc' },
        });

        let remaining = reqItem.quantity;
        for (const b of eligibleBatches) {
          if (remaining <= 0) break;
          const take = Math.min(b.stockQty, remaining);
          allocations.push({ batch: b, qty: take });
          remaining -= take;
        }
        if (remaining > 0) {
          throw new AppError(
            `Insufficient non-expired stock for ${medicine.name} (Short by ${remaining})`,
            400
          );
        }
      }

      // Distribute item discount proportionally if split across multiple FEFO batches
      const itemDiscountTotal = reqItem.discountPaise || 0;
      let discountAllocated = 0;

      for (let i = 0; i < allocations.length; i++) {
        const { batch, qty } = allocations[i];
        const isLast = i === allocations.length - 1;
        const lineDiscount = isLast
          ? itemDiscountTotal - discountAllocated
          : Math.round((itemDiscountTotal * qty) / reqItem.quantity);
        discountAllocated += lineDiscount;

        const gstCalc = calculateLineGst({
          quantity: qty,
          unitPricePaise: batch.sellingRatePaise,
          discountPaise: lineDiscount,
          gstRateBps: medicine.gstRateBps,
          priceMode,
          supplyType,
        });

        subtotalPaise += gstCalc.taxablePaise;
        totalDiscountPaise += gstCalc.discountPaise;
        totalCgstPaise += gstCalc.cgstPaise;
        totalSgstPaise += gstCalc.sgstPaise;
        totalIgstPaise += gstCalc.igstPaise;
        rawTotalPaise += gstCalc.lineTotalPaise;

        preparedItems.push({
          medicine,
          batch,
          quantity: qty,
          unitPricePaise: batch.sellingRatePaise,
          mrpPaise: batch.mrpPaise,
          costPricePaise: batch.effectiveCostPaise,
          ...gstCalc,
        });
      }
    }

    const { roundedTotalPaise, roundOffPaise } = computeInvoiceRoundOff(rawTotalPaise);

    // Validate payments
    const totalPaymentInput = payments.reduce((sum, p) => sum + p.amountPaise, 0);
    if (totalPaymentInput !== roundedTotalPaise) {
      throw new AppError(
        `Payment total (₹${(totalPaymentInput / 100).toFixed(2)}) must equal invoice total (₹${(
          roundedTotalPaise / 100
        ).toFixed(2)})`,
        400
      );
    }

    const creditAmountPaise = payments
      .filter((p) => p.method === PAYMENT_MODES.CREDIT)
      .reduce((sum, p) => sum + p.amountPaise, 0);

    const paidNowPaise = roundedTotalPaise - creditAmountPaise;
    let paymentStatus = 'PAID';
    if (creditAmountPaise === roundedTotalPaise) {
      paymentStatus = 'CREDIT';
    } else if (creditAmountPaise > 0) {
      paymentStatus = 'PARTIAL';
    }

    if (creditAmountPaise > 0) {
      if (!customer) {
        throw new AppError('Customer selection is required for credit sales', 400);
      }
      if (
        customer.creditLimitPaise > 0 &&
        customer.currentCreditPaise + creditAmountPaise > customer.creditLimitPaise
      ) {
        throw new AppError('Customer credit limit exceeded', 400);
      }
      await tx.customer.update({
        where: { id: customer.id },
        data: { currentCreditPaise: { increment: creditAmountPaise } },
      });
    }

    const invoiceNo = await nextDocumentNumber(tx, 'SALE', invoicePrefix);

    const sale = await tx.sale.create({
      data: {
        invoiceNo,
        idempotencyKey: idempotencyKey || null,
        customerId: customer?.id || null,
        patientName,
        doctorName,
        supplyType,
        priceMode,
        subtotalPaise,
        discountPaise: totalDiscountPaise,
        cgstPaise: totalCgstPaise,
        sgstPaise: totalSgstPaise,
        igstPaise: totalIgstPaise,
        roundOffPaise,
        totalPaise: roundedTotalPaise,
        paidPaise: paidNowPaise,
        paymentStatus,
        createdById: user.id,
      },
    });

    // Deduct stock atomically, insert SaleItems and StockLedger
    for (const line of preparedItems) {
      const updatedBatch = await tx.medicineBatch.updateMany({
        where: {
          id: line.batch.id,
          stockQty: { gte: line.quantity },
          isBlocked: false,
        },
        data: {
          stockQty: { decrement: line.quantity },
        },
      });
      if (updatedBatch.count === 0) {
        throw new AppError(`Concurrent stock conflict on batch ${line.batch.batchNo}`, 409);
      }

      const freshBatch = await tx.medicineBatch.findUnique({ where: { id: line.batch.id } });

      await tx.saleItem.create({
        data: {
          saleId: sale.id,
          medicineId: line.medicine.id,
          batchId: line.batch.id,
          quantity: line.quantity,
          unitPricePaise: line.unitPricePaise,
          mrpPaise: line.mrpPaise,
          costPricePaise: line.costPricePaise,
          discountPaise: line.discountPaise,
          taxablePaise: line.taxablePaise,
          gstRateBps: line.gstRateBps,
          cgstPaise: line.cgstPaise,
          sgstPaise: line.sgstPaise,
          igstPaise: line.igstPaise,
          taxPaise: line.taxPaise,
          lineTotalPaise: line.lineTotalPaise,
        },
      });

      await tx.stockLedger.create({
        data: {
          medicineId: line.medicine.id,
          batchId: line.batch.id,
          transactionType: LEDGER_TYPES.SALE,
          referenceType: 'SALE',
          referenceId: sale.id,
          quantityIn: 0,
          quantityOut: line.quantity,
          balanceQty: freshBatch.stockQty,
          notes: `POS Sale ${invoiceNo}`,
          createdById: user.id,
        },
      });
    }

    // Record Payments & Cash Register inflow
    let cashInflowPaise = 0;
    for (const p of payments) {
      await tx.payment.create({
        data: {
          saleId: sale.id,
          customerId: customer?.id || null,
          paymentMode: p.method,
          amountPaise: p.amountPaise,
          reference: p.reference || null,
          createdById: user.id,
        },
      });
      if (p.method === PAYMENT_MODES.CASH) {
        cashInflowPaise += p.amountPaise;
      }
    }

    if (cashInflowPaise > 0) {
      const openRegister = await tx.cashRegister.findFirst({
        where: { status: 'OPEN' },
        orderBy: { id: 'desc' },
      });
      if (openRegister) {
        await tx.cashTransaction.create({
          data: {
            registerId: openRegister.id,
            type: 'INFLOW',
            category: 'SALE',
            amountPaise: cashInflowPaise,
            referenceType: 'SALE',
            referenceId: sale.id,
            description: `Cash sale ${invoiceNo}`,
            createdById: user.id,
          },
        });
      }
    }

    await recordAudit(tx, {
      userId: user.id,
      action: 'CREATE_SALE',
      entityType: 'Sale',
      entityId: sale.id,
      details: { invoiceNo, totalPaise: roundedTotalPaise, paymentStatus },
    });

    return tx.sale.findUnique({
      where: { id: sale.id },
      include: {
        items: { include: { medicine: true, batch: true } },
        payments: true,
        customer: true,
      },
    });
  });
}

module.exports = { createSaleInvoice };

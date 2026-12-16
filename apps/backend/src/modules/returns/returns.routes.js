const express = require('express');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { authenticate, requirePermission } = require('../../middleware/auth.middleware');
const { AppError } = require('../../middleware/error.middleware');
const { nextDocumentNumber } = require('../../utils/sequence');
const { recordAudit } = require('../audit/audit.service');
const { LEDGER_TYPES } = require('../../../../../shared/constants/pharmacy');

const router = express.Router();

router.get('/sales-returns', authenticate, async (req, res, next) => {
  try {
    const returns = await prisma.salesReturn.findMany({
      include: {
        sale: { select: { invoiceNo: true } },
        customer: { select: { id: true, name: true } },
        items: { include: { medicine: true, batch: true } },
      },
      orderBy: { id: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: returns });
  } catch (err) {
    next(err);
  }
});

const salesReturnSchema = z.object({
  saleId: z.number().int().positive(),
  reason: z.string().min(3),
  refundMode: z.enum(['CASH', 'UPI', 'CREDIT_ADJUST']).default('CASH'),
  items: z
    .array(
      z.object({
        saleItemId: z.number().int().positive(),
        quantity: z.number().int().positive(),
        isResalable: z.boolean().default(true),
      })
    )
    .min(1),
});

router.post('/sales-returns', authenticate, requirePermission('RETURNS_MANAGE'), async (req, res, next) => {
  try {
    const data = salesReturnSchema.parse(req.body);

    const created = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id: data.saleId },
        include: {
          items: { include: { returnItems: true } },
          customer: true,
        },
      });
      if (!sale) throw new AppError('Original sale invoice not found', 404);

      let subtotalPaise = 0;
      let cgstPaise = 0;
      let sgstPaise = 0;
      let igstPaise = 0;
      let totalPaise = 0;

      const prepared = [];

      for (const reqItem of data.items) {
        const saleItem = sale.items.find((si) => si.id === reqItem.saleItemId);
        if (!saleItem) {
          throw new AppError(`Sale item ${reqItem.saleItemId} does not belong to invoice ${sale.invoiceNo}`, 400);
        }
        const alreadyReturned = saleItem.returnItems.reduce((s, r) => s + r.quantity, 0);
        const maxReturnable = saleItem.quantity - alreadyReturned;
        if (reqItem.quantity > maxReturnable) {
          throw new AppError(
            `Cannot return ${reqItem.quantity} units (max returnable: ${maxReturnable})`,
            400
          );
        }

        const ratio = reqItem.quantity / saleItem.quantity;
        const itemTaxable = Math.round(saleItem.taxablePaise * ratio);
        const itemCgst = Math.round(saleItem.cgstPaise * ratio);
        const itemSgst = Math.round(saleItem.sgstPaise * ratio);
        const itemIgst = Math.round(saleItem.igstPaise * ratio);
        const itemTax = itemCgst + itemSgst + itemIgst;
        const itemAmount = Math.round(saleItem.lineTotalPaise * ratio);

        subtotalPaise += itemTaxable;
        cgstPaise += itemCgst;
        sgstPaise += itemSgst;
        igstPaise += itemIgst;
        totalPaise += itemAmount;

        prepared.push({
          saleItem,
          quantity: reqItem.quantity,
          isResalable: reqItem.isResalable,
          itemTax,
          itemAmount,
        });
      }

      const creditNoteNo = await nextDocumentNumber(tx, 'SALES_RETURN', 'SR');

      const salesReturn = await tx.salesReturn.create({
        data: {
          creditNoteNo,
          saleId: sale.id,
          customerId: sale.customerId,
          reason: data.reason,
          subtotalPaise,
          cgstPaise,
          sgstPaise,
          igstPaise,
          totalPaise,
          refundMode: data.refundMode,
          createdById: req.user.id,
        },
      });

      for (const p of prepared) {
        await tx.salesReturnItem.create({
          data: {
            returnId: salesReturn.id,
            saleItemId: p.saleItem.id,
            medicineId: p.saleItem.medicineId,
            batchId: p.saleItem.batchId,
            quantity: p.quantity,
            isResalable: p.isResalable,
            unitPricePaise: p.saleItem.unitPricePaise,
            taxPaise: p.itemTax,
            amountPaise: p.itemAmount,
          },
        });

        let updatedBatch;
        if (p.isResalable) {
          updatedBatch = await tx.medicineBatch.update({
            where: { id: p.saleItem.batchId },
            data: { stockQty: { increment: p.quantity } },
          });
        } else {
          updatedBatch = await tx.medicineBatch.update({
            where: { id: p.saleItem.batchId },
            data: { blockedQty: { increment: p.quantity } },
          });
        }

        await tx.stockLedger.create({
          data: {
            medicineId: p.saleItem.medicineId,
            batchId: p.saleItem.batchId,
            transactionType: p.isResalable ? LEDGER_TYPES.SALES_RETURN : LEDGER_TYPES.DAMAGED,
            referenceType: 'SALES_RETURN',
            referenceId: salesReturn.id,
            quantityIn: p.isResalable ? p.quantity : 0,
            quantityOut: 0,
            balanceQty: updatedBatch.stockQty,
            notes: `Sales Return ${creditNoteNo} (${p.isResalable ? 'Resalable' : 'Damaged/Blocked'})`,
            createdById: req.user.id,
          },
        });
      }

      if (data.refundMode === 'CREDIT_ADJUST' && sale.customerId) {
        const cust = await tx.customer.findUnique({ where: { id: sale.customerId } });
        if (cust && cust.currentCreditPaise > 0) {
          const dec = Math.min(cust.currentCreditPaise, totalPaise);
          await tx.customer.update({
            where: { id: cust.id },
            data: { currentCreditPaise: { decrement: dec } },
          });
        }
      } else if (data.refundMode === 'CASH') {
        const openRegister = await tx.cashRegister.findFirst({
          where: { status: 'OPEN' },
          orderBy: { id: 'desc' },
        });
        if (openRegister) {
          await tx.cashTransaction.create({
            data: {
              registerId: openRegister.id,
              type: 'OUTFLOW',
              category: 'RETURN',
              amountPaise: totalPaise,
              referenceType: 'SALES_RETURN',
              referenceId: salesReturn.id,
              description: `Cash refund ${creditNoteNo}`,
              createdById: req.user.id,
            },
          });
        }
      }

      await recordAudit(tx, {
        userId: req.user.id,
        action: 'CREATE_SALES_RETURN',
        entityType: 'SalesReturn',
        entityId: salesReturn.id,
        details: { creditNoteNo, totalPaise },
      });

      return tx.salesReturn.findUnique({
        where: { id: salesReturn.id },
        include: { items: { include: { medicine: true, batch: true } } },
      });
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

router.get('/purchase-returns', authenticate, async (req, res, next) => {
  try {
    const returns = await prisma.purchaseReturn.findMany({
      include: {
        purchase: { select: { invoiceNo: true } },
        supplier: { select: { id: true, name: true } },
        items: { include: { medicine: true, batch: true } },
      },
      orderBy: { id: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: returns });
  } catch (err) {
    next(err);
  }
});

const purchaseReturnSchema = z.object({
  purchaseId: z.number().int().positive(),
  reason: z.string().min(3),
  items: z
    .array(
      z.object({
        batchId: z.number().int().positive(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

router.post('/purchase-returns', authenticate, requirePermission('RETURNS_MANAGE'), async (req, res, next) => {
  try {
    const data = purchaseReturnSchema.parse(req.body);

    const created = await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.findUnique({
        where: { id: data.purchaseId },
        include: { items: true, supplier: true },
      });
      if (!purchase) throw new AppError('Original purchase not found', 404);

      let subtotalPaise = 0;
      let taxPaise = 0;
      let totalPaise = 0;
      const prepared = [];

      for (const reqItem of data.items) {
        const purItem = purchase.items.find((pi) => pi.batchId === reqItem.batchId);
        if (!purItem) throw new AppError(`Batch ${reqItem.batchId} not in purchase ${purchase.invoiceNo}`, 400);

        const batch = await tx.medicineBatch.findUnique({ where: { id: reqItem.batchId } });
        if (!batch || batch.stockQty < reqItem.quantity) {
          throw new AppError(`Insufficient stock in batch ${batch?.batchNo || reqItem.batchId} to return`, 400);
        }

        const itemTaxable = purItem.ratePaise * reqItem.quantity;
        const itemTax = Math.round((itemTaxable * purItem.gstRateBps) / 10000);
        const itemAmount = itemTaxable + itemTax;

        subtotalPaise += itemTaxable;
        taxPaise += itemTax;
        totalPaise += itemAmount;

        prepared.push({ purItem, batch, quantity: reqItem.quantity, itemTax, itemAmount });
      }

      const returnNo = await nextDocumentNumber(tx, 'PURCHASE_RETURN', 'PR');
      const purReturn = await tx.purchaseReturn.create({
        data: {
          returnNo,
          purchaseId: purchase.id,
          supplierId: purchase.supplierId,
          reason: data.reason,
          subtotalPaise,
          taxPaise,
          totalPaise,
          createdById: req.user.id,
        },
      });

      for (const p of prepared) {
        await tx.purchaseReturnItem.create({
          data: {
            returnId: purReturn.id,
            medicineId: p.purItem.medicineId,
            batchId: p.batch.id,
            quantity: p.quantity,
            ratePaise: p.purItem.ratePaise,
            taxPaise: p.itemTax,
            amountPaise: p.itemAmount,
          },
        });

        const updatedBatch = await tx.medicineBatch.update({
          where: { id: p.batch.id },
          data: { stockQty: { decrement: p.quantity } },
        });

        await tx.stockLedger.create({
          data: {
            medicineId: p.purItem.medicineId,
            batchId: p.batch.id,
            transactionType: LEDGER_TYPES.PURCHASE_RETURN,
            referenceType: 'PURCHASE_RETURN',
            referenceId: purReturn.id,
            quantityIn: 0,
            quantityOut: p.quantity,
            balanceQty: updatedBatch.stockQty,
            notes: `Purchase Return ${returnNo}`,
            createdById: req.user.id,
          },
        });
      }

      if (purchase.supplier.currentBalancePaise > 0) {
        const dec = Math.min(purchase.supplier.currentBalancePaise, totalPaise);
        await tx.supplier.update({
          where: { id: purchase.supplierId },
          data: { currentBalancePaise: { decrement: dec } },
        });
      }

      return tx.purchaseReturn.findUnique({
        where: { id: purReturn.id },
        include: { items: { include: { medicine: true, batch: true } } },
      });
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

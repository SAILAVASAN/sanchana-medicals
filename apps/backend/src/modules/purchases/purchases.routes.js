const express = require('express');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { authenticate, requirePermission } = require('../../middleware/auth.middleware');
const { AppError } = require('../../middleware/error.middleware');
const { calculateLineGst } = require('../gst/gst.service');
const { computeInvoiceRoundOff } = require('../../utils/money');
const { nextDocumentNumber } = require('../../utils/sequence');
const { recordAudit } = require('../audit/audit.service');
const { LEDGER_TYPES } = require('../../../../../shared/constants/pharmacy');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const purchases = await prisma.purchase.findMany({
      include: {
        supplier: { select: { id: true, name: true, gstin: true } },
        items: { include: { medicine: true, batch: true } },
      },
      orderBy: { id: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: purchases });
  } catch (err) {
    next(err);
  }
});

const purchaseSchema = z.object({
  supplierId: z.number().int().positive(),
  supplierInvoiceNo: z.string().min(1),
  invoiceDate: z.string().min(1),
  supplyType: z.enum(['INTRA_STATE', 'INTER_STATE']).default('INTRA_STATE'),
  paidPaise: z.number().int().min(0).default(0),
  notes: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        medicineId: z.number().int().positive(),
        batchNo: z.string().min(1),
        expiryDate: z.string().min(1),
        manufacturingDate: z.string().optional().nullable(),
        quantity: z.number().int().positive(),
        freeQty: z.number().int().min(0).default(0),
        ratePaise: z.number().int().min(0),
        mrpPaise: z.number().int().positive(),
        sellingRatePaise: z.number().int().positive(),
        discountPaise: z.number().int().min(0).default(0),
      })
    )
    .min(1),
});

router.post('/', authenticate, requirePermission('PURCHASE_MANAGE'), async (req, res, next) => {
  try {
    const data = purchaseSchema.parse(req.body);

    const purchase = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id: data.supplierId } });
      if (!supplier) throw new AppError('Supplier not found', 404);

      let subtotalPaise = 0;
      let totalDiscountPaise = 0;
      let totalCgstPaise = 0;
      let totalSgstPaise = 0;
      let totalIgstPaise = 0;
      let rawTotalPaise = 0;

      const preparedLines = [];

      for (const item of data.items) {
        const medicine = await tx.medicine.findUnique({ where: { id: item.medicineId } });
        if (!medicine) throw new AppError(`Medicine ID ${item.medicineId} not found`, 404);

        const gstCalc = calculateLineGst({
          quantity: item.quantity,
          unitPricePaise: item.ratePaise,
          discountPaise: item.discountPaise,
          gstRateBps: medicine.gstRateBps,
          priceMode: 'EXCLUSIVE',
          supplyType: data.supplyType,
        });

        const totalReceivedQty = item.quantity + item.freeQty;
        const effectiveCostPaise = Math.round(gstCalc.taxablePaise / totalReceivedQty);

        subtotalPaise += gstCalc.taxablePaise;
        totalDiscountPaise += gstCalc.discountPaise;
        totalCgstPaise += gstCalc.cgstPaise;
        totalSgstPaise += gstCalc.sgstPaise;
        totalIgstPaise += gstCalc.igstPaise;
        rawTotalPaise += gstCalc.lineTotalPaise;

        preparedLines.push({
          ...item,
          medicine,
          gstCalc,
          totalReceivedQty,
          effectiveCostPaise,
        });
      }

      const { roundedTotalPaise, roundOffPaise } = computeInvoiceRoundOff(rawTotalPaise);
      const paidPaise = Math.min(data.paidPaise, roundedTotalPaise);
      const unpaidPaise = roundedTotalPaise - paidPaise;
      const paymentStatus = paidPaise === 0 ? 'UNPAID' : paidPaise === roundedTotalPaise ? 'PAID' : 'PARTIAL';

      const invoiceNo = await nextDocumentNumber(tx, 'PURCHASE', 'PUR');

      const createdPurchase = await tx.purchase.create({
        data: {
          invoiceNo,
          supplierId: supplier.id,
          supplierInvoiceNo: data.supplierInvoiceNo,
          invoiceDate: new Date(data.invoiceDate),
          supplyType: data.supplyType,
          subtotalPaise,
          discountPaise: totalDiscountPaise,
          cgstPaise: totalCgstPaise,
          sgstPaise: totalSgstPaise,
          igstPaise: totalIgstPaise,
          roundOffPaise,
          totalPaise: roundedTotalPaise,
          paidPaise,
          paymentStatus,
          notes: data.notes || null,
          createdById: req.user.id,
        },
      });

      for (const line of preparedLines) {
        const existingBatch = await tx.medicineBatch.findUnique({
          where: {
            medicineId_batchNo: {
              medicineId: line.medicine.id,
              batchNo: line.batchNo,
            },
          },
        });

        let batch;
        if (existingBatch) {
          batch = await tx.medicineBatch.update({
            where: { id: existingBatch.id },
            data: {
              expiryDate: new Date(line.expiryDate),
              purchaseRatePaise: line.ratePaise,
              effectiveCostPaise: line.effectiveCostPaise,
              mrpPaise: line.mrpPaise,
              sellingRatePaise: line.sellingRatePaise,
              stockQty: { increment: line.totalReceivedQty },
            },
          });
        } else {
          batch = await tx.medicineBatch.create({
            data: {
              medicineId: line.medicine.id,
              batchNo: line.batchNo,
              expiryDate: new Date(line.expiryDate),
              manufacturingDate: line.manufacturingDate ? new Date(line.manufacturingDate) : null,
              purchaseRatePaise: line.ratePaise,
              effectiveCostPaise: line.effectiveCostPaise,
              mrpPaise: line.mrpPaise,
              sellingRatePaise: line.sellingRatePaise,
              stockQty: line.totalReceivedQty,
            },
          });
        }

        await tx.purchaseItem.create({
          data: {
            purchaseId: createdPurchase.id,
            medicineId: line.medicine.id,
            batchId: batch.id,
            quantity: line.quantity,
            freeQty: line.freeQty,
            ratePaise: line.ratePaise,
            mrpPaise: line.mrpPaise,
            sellingRatePaise: line.sellingRatePaise,
            discountPaise: line.discountPaise,
            taxablePaise: line.gstCalc.taxablePaise,
            gstRateBps: line.medicine.gstRateBps,
            taxPaise: line.gstCalc.taxPaise,
            lineTotalPaise: line.gstCalc.lineTotalPaise,
          },
        });

        await tx.stockLedger.create({
          data: {
            medicineId: line.medicine.id,
            batchId: batch.id,
            transactionType: LEDGER_TYPES.PURCHASE,
            referenceType: 'PURCHASE',
            referenceId: createdPurchase.id,
            quantityIn: line.totalReceivedQty,
            quantityOut: 0,
            balanceQty: batch.stockQty,
            notes: `Purchase ${invoiceNo} (Paid: ${line.quantity}, Free: ${line.freeQty})`,
            createdById: req.user.id,
          },
        });
      }

      if (unpaidPaise > 0) {
        await tx.supplier.update({
          where: { id: supplier.id },
          data: { currentBalancePaise: { increment: unpaidPaise } },
        });
      }

      if (paidPaise > 0) {
        await tx.supplierPayment.create({
          data: {
            supplierId: supplier.id,
            purchaseId: createdPurchase.id,
            amountPaise: paidPaise,
            paymentMode: 'CASH',
            notes: `Initial payment on purchase ${invoiceNo}`,
            createdById: req.user.id,
          },
        });
      }

      await recordAudit(tx, {
        userId: req.user.id,
        action: 'CREATE_PURCHASE',
        entityType: 'Purchase',
        entityId: createdPurchase.id,
        details: { invoiceNo, totalPaise: roundedTotalPaise },
      });

      return tx.purchase.findUnique({
        where: { id: createdPurchase.id },
        include: {
          supplier: true,
          items: { include: { medicine: true, batch: true } },
        },
      });
    });

    res.status(201).json({ success: true, data: purchase });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

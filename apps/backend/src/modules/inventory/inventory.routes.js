const express = require('express');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { authenticate, requirePermission } = require('../../middleware/auth.middleware');
const { AppError } = require('../../middleware/error.middleware');
const { recordAudit } = require('../audit/audit.service');

const router = express.Router();

router.get('/stock', authenticate, async (req, res, next) => {
  try {
    const batches = await prisma.medicineBatch.findMany({
      include: {
        medicine: {
          include: { category: true, manufacturer: true },
        },
      },
      orderBy: [{ expiryDate: 'asc' }],
    });

    const now = new Date();
    const data = batches.map((b) => {
      const daysToExpiry = Math.ceil((new Date(b.expiryDate) - now) / (1000 * 60 * 60 * 24));
      return {
        ...b,
        daysToExpiry,
        isExpired: daysToExpiry <= 0,
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/alerts', authenticate, async (req, res, next) => {
  try {
    const settings = await prisma.shopSetting.findUnique({ where: { id: 1 } });
    const days90 = settings?.expiryAlertDays90 || 90;
    const now = new Date();
    const horizon = new Date(now.getTime() + days90 * 24 * 60 * 60 * 1000);

    const [batches, medicines] = await Promise.all([
      prisma.medicineBatch.findMany({
        where: {
          stockQty: { gt: 0 },
          expiryDate: { lte: horizon },
        },
        include: { medicine: true },
        orderBy: { expiryDate: 'asc' },
      }),
      prisma.medicine.findMany({
        where: { isActive: true },
        include: {
          batches: {
            where: { isBlocked: false, expiryDate: { gt: now }, stockQty: { gt: 0 } },
          },
        },
      }),
    ]);

    const expired = [];
    const nearExpiry = [];
    for (const b of batches) {
      const daysToExpiry = Math.ceil((new Date(b.expiryDate) - now) / (1000 * 60 * 60 * 24));
      if (daysToExpiry <= 0) {
        expired.push({ ...b, daysToExpiry });
      } else {
        nearExpiry.push({ ...b, daysToExpiry });
      }
    }

    const lowStock = medicines
      .map((m) => {
        const available = m.batches.reduce((s, b) => s + b.stockQty, 0);
        return {
          id: m.id,
          name: m.name,
          rackNumber: m.rackNumber,
          minimumStock: m.minimumStock,
          availableStock: available,
        };
      })
      .filter((m) => m.availableStock < m.minimumStock);

    res.json({
      success: true,
      data: {
        expired,
        nearExpiry,
        lowStock,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/ledger', authenticate, async (req, res, next) => {
  try {
    const medicineId = req.query.medicineId ? Number(req.query.medicineId) : undefined;
    const batchId = req.query.batchId ? Number(req.query.batchId) : undefined;
    const ledger = await prisma.stockLedger.findMany({
      where: {
        ...(medicineId ? { medicineId } : {}),
        ...(batchId ? { batchId } : {}),
      },
      include: {
        medicine: { select: { id: true, name: true } },
        batch: { select: { id: true, batchNo: true, expiryDate: true } },
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: { id: 'desc' },
      take: 200,
    });
    res.json({ success: true, data: ledger });
  } catch (err) {
    next(err);
  }
});

const adjustSchema = z.object({
  batchId: z.number().int().positive(),
  adjustmentType: z.enum(['INCREASE', 'DECREASE', 'DAMAGED', 'EXPIRED_BLOCK']),
  quantity: z.number().int().positive(),
  reason: z.string().min(3),
});

router.post('/adjustments', authenticate, requirePermission('INVENTORY_ADJUST'), async (req, res, next) => {
  try {
    const data = adjustSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const batch = await tx.medicineBatch.findUnique({
        where: { id: data.batchId },
      });
      if (!batch) throw new AppError('Batch not found', 404);

      let newStockQty = batch.stockQty;
      let newBlockedQty = batch.blockedQty;
      let isBlocked = batch.isBlocked;
      let blockReason = batch.blockReason;
      let quantityIn = 0;
      let quantityOut = 0;

      if (data.adjustmentType === 'INCREASE') {
        newStockQty += data.quantity;
        quantityIn = data.quantity;
      } else if (data.adjustmentType === 'DECREASE') {
        if (batch.stockQty < data.quantity) throw new AppError('Insufficient stock for decrease', 400);
        newStockQty -= data.quantity;
        quantityOut = data.quantity;
      } else if (data.adjustmentType === 'DAMAGED' || data.adjustmentType === 'EXPIRED_BLOCK') {
        if (batch.stockQty < data.quantity) throw new AppError('Insufficient stock to block', 400);
        newStockQty -= data.quantity;
        newBlockedQty += data.quantity;
        quantityOut = data.quantity;
        if (data.adjustmentType === 'EXPIRED_BLOCK' && newStockQty === 0) {
          isBlocked = true;
          blockReason = data.reason;
        }
      }

      const updatedBatch = await tx.medicineBatch.update({
        where: { id: batch.id },
        data: {
          stockQty: newStockQty,
          blockedQty: newBlockedQty,
          isBlocked,
          blockReason,
        },
      });

      const adjustment = await tx.stockAdjustment.create({
        data: {
          medicineId: batch.medicineId,
          batchId: batch.id,
          adjustmentType: data.adjustmentType,
          quantity: data.quantity,
          reason: data.reason,
          userId: req.user.id,
        },
      });

      await tx.stockLedger.create({
        data: {
          medicineId: batch.medicineId,
          batchId: batch.id,
          transactionType: data.adjustmentType === 'INCREASE' || data.adjustmentType === 'DECREASE'
            ? 'ADJUSTMENT'
            : data.adjustmentType,
          referenceType: 'STOCK_ADJUSTMENT',
          referenceId: adjustment.id,
          quantityIn,
          quantityOut,
          balanceQty: updatedBatch.stockQty,
          notes: data.reason,
          createdById: req.user.id,
        },
      });

      await recordAudit(tx, {
        userId: req.user.id,
        action: `STOCK_${data.adjustmentType}`,
        entityType: 'MedicineBatch',
        entityId: batch.id,
        details: data,
      });

      return { adjustment, batch: updatedBatch };
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

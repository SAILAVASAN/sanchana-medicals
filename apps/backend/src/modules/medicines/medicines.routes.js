const express = require('express');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { authenticate, requirePermission } = require('../../middleware/auth.middleware');
const { AppError } = require('../../middleware/error.middleware');

const router = express.Router();

const medicineSchema = z.object({
  name: z.string().min(1),
  genericName: z.string().optional().nullable(),
  barcode: z.string().optional().nullable(),
  manufacturerId: z.number().int().positive().optional().nullable(),
  categoryId: z.number().int().positive().optional().nullable(),
  hsnCode: z.string().min(2).default('3004'),
  gstRateBps: z.number().int().min(0).max(2800).default(1200),
  unit: z.string().default('Strip'),
  packSize: z.string().default('10 tablets'),
  minimumStock: z.number().int().min(0).default(20),
  rackNumber: z.string().optional().nullable(),
  scheduleType: z.enum(['OTC', 'H', 'H1', 'X']).default('OTC'),
  prescriptionRequired: z.boolean().default(false),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const where = {
      isActive: true,
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { genericName: { contains: q } },
              { barcode: { contains: q } },
            ],
          }
        : {}),
    };

    const medicines = await prisma.medicine.findMany({
      where,
      include: {
        category: true,
        manufacturer: true,
        batches: {
          where: { stockQty: { gt: 0 } },
          orderBy: { expiryDate: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
      take: 200,
    });

    const now = new Date();
    const enriched = medicines.map((m) => {
      const totalStock = m.batches.reduce((sum, b) => sum + b.stockQty, 0);
      const eligibleBatches = m.batches.filter(
        (b) => !b.isBlocked && new Date(b.expiryDate) > now && b.stockQty > 0
      );
      const sellableStock = eligibleBatches.reduce((sum, b) => sum + b.stockQty, 0);
      return {
        ...m,
        totalStock,
        sellableStock,
        fefoBatch: eligibleBatches[0] || null,
        isLowStock: sellableStock < m.minimumStock,
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
});

router.get('/meta', authenticate, async (req, res, next) => {
  try {
    const [categories, manufacturers, taxRates] = await Promise.all([
      prisma.medicineCategory.findMany({ orderBy: { name: 'asc' } }),
      prisma.manufacturer.findMany({ orderBy: { name: 'asc' } }),
      prisma.taxRate.findMany({ where: { isActive: true }, orderBy: { rateBps: 'asc' } }),
    ]);
    res.json({ success: true, data: { categories, manufacturers, taxRates } });
  } catch (err) {
    next(err);
  }
});

router.get('/barcode/:barcode', authenticate, async (req, res, next) => {
  try {
    const medicine = await prisma.medicine.findUnique({
      where: { barcode: req.params.barcode },
      include: {
        category: true,
        manufacturer: true,
        batches: {
          where: { stockQty: { gt: 0 }, isBlocked: false },
          orderBy: { expiryDate: 'asc' },
        },
      },
    });
    if (!medicine) throw new AppError('Medicine not found for barcode', 404);
    const now = new Date();
    const eligibleBatches = medicine.batches.filter((b) => new Date(b.expiryDate) > now);
    res.json({
      success: true,
      data: {
        ...medicine,
        eligibleBatches,
        fefoBatch: eligibleBatches[0] || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const medicine = await prisma.medicine.findUnique({
      where: { id },
      include: {
        category: true,
        manufacturer: true,
        batches: { orderBy: { expiryDate: 'asc' } },
      },
    });
    if (!medicine) throw new AppError('Medicine not found', 404);
    res.json({ success: true, data: medicine });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/batches', authenticate, async (req, res, next) => {
  try {
    const medicineId = Number(req.params.id);
    const onlySellable = req.query.sellable === 'true';
    const now = new Date();
    const batches = await prisma.medicineBatch.findMany({
      where: {
        medicineId,
        ...(onlySellable
          ? {
              stockQty: { gt: 0 },
              isBlocked: false,
              expiryDate: { gt: now },
            }
          : {}),
      },
      orderBy: { expiryDate: 'asc' },
    });
    res.json({ success: true, data: batches });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requirePermission('MEDICINE_MANAGE'), async (req, res, next) => {
  try {
    const data = medicineSchema.parse(req.body);
    const created = await prisma.medicine.create({
      data: {
        ...data,
        barcode: data.barcode || null,
      },
      include: { category: true, manufacturer: true },
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, requirePermission('MEDICINE_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = medicineSchema.partial().parse(req.body);
    const updated = await prisma.medicine.update({
      where: { id },
      data,
      include: { category: true, manufacturer: true },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

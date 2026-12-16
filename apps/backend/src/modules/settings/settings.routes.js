const express = require('express');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { authenticate, requirePermission } = require('../../middleware/auth.middleware');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const [settings, taxRates, backupLogs] = await Promise.all([
      prisma.shopSetting.findUnique({ where: { id: 1 } }),
      prisma.taxRate.findMany({ orderBy: { rateBps: 'asc' } }),
      prisma.backupLog.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);
    res.json({ success: true, data: { settings, taxRates, backupLogs } });
  } catch (err) {
    next(err);
  }
});

const updateSettingsSchema = z.object({
  shopName: z.string().min(2).optional(),
  address: z.string().min(3).optional(),
  state: z.string().min(2).optional(),
  stateCode: z.string().min(1).optional(),
  phone: z.string().min(5).optional(),
  email: z.string().optional().nullable(),
  gstin: z.string().min(5).optional(),
  drugLicenseNo: z.string().min(3).optional(),
  pharmacistName: z.string().min(2).optional(),
  pharmacistRegNo: z.string().min(2).optional(),
  defaultLowStockThreshold: z.number().int().min(1).optional(),
  expiryAlertDays30: z.number().int().min(1).optional(),
  expiryAlertDays60: z.number().int().min(1).optional(),
  expiryAlertDays90: z.number().int().min(1).optional(),
  invoicePrefix: z.string().min(1).optional(),
  thermalPaperWidthMm: z.number().int().min(58).max(80).optional(),
});

router.put('/', authenticate, requirePermission('SETTINGS_MANAGE'), async (req, res, next) => {
  try {
    const data = updateSettingsSchema.parse(req.body);
    const updated = await prisma.shopSetting.update({
      where: { id: 1 },
      data,
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', authenticate, requirePermission('SETTINGS_MANAGE'), async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { user: { select: { username: true, fullName: true } } },
      orderBy: { id: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

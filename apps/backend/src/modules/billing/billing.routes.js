const express = require('express');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { authenticate, requirePermission } = require('../../middleware/auth.middleware');
const { AppError } = require('../../middleware/error.middleware');
const { createSaleInvoice } = require('./billing.service');
const { generateInvoicePdfBuffer } = require('./invoice-pdf.service');

const router = express.Router();

const createSaleSchema = z.object({
  customerId: z.number().int().positive().optional().nullable(),
  patientName: z.string().optional().nullable(),
  patientAgeGender: z.string().optional().nullable(),
  doctorName: z.string().optional().nullable(),
  showCustomerOnInvoice: z.boolean().default(true),
  supplyType: z.enum(['INTRA_STATE', 'INTER_STATE']).default('INTRA_STATE'),
  priceMode: z.enum(['EXCLUSIVE', 'INCLUSIVE']).default('EXCLUSIVE'),
  idempotencyKey: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        medicineId: z.number().int().positive(),
        batchId: z.number().int().positive().optional().nullable(),
        quantity: z.number().int().positive(),
        isLoose: z.boolean().default(false),
        discountPaise: z.number().int().min(0).default(0),
      })
    )
    .min(1),
  payments: z
    .array(
      z.object({
        method: z.enum(['CASH', 'UPI', 'CARD', 'CREDIT']),
        amountPaise: z.number().int().positive(),
        reference: z.string().optional().nullable(),
      })
    )
    .min(1),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const sales = await prisma.sale.findMany({
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        payments: true,
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: { id: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: sales });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requirePermission('BILLING_CREATE'), async (req, res, next) => {
  try {
    const payload = createSaleSchema.parse(req.body);
    const sale = await createSaleInvoice(payload, req.user);
    res.status(201).json({ success: true, data: sale });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const sale = await prisma.sale.findUnique({
      where: { id },
      include: {
        items: { include: { medicine: true, batch: true } },
        payments: true,
        customer: true,
        createdBy: { select: { id: true, fullName: true } },
      },
    });
    if (!sale) throw new AppError('Invoice not found', 404);
    res.json({ success: true, data: sale });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/print', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const format = req.query.format === 'THERMAL' ? 'THERMAL' : 'A4';
    const [sale, settings] = await Promise.all([
      prisma.sale.findUnique({
        where: { id },
        include: {
          items: { include: { medicine: true, batch: true } },
          payments: true,
          customer: true,
        },
      }),
      prisma.shopSetting.findUnique({ where: { id: 1 } }),
    ]);

    if (!sale) throw new AppError('Invoice not found', 404);
    const pdfBuffer = await generateInvoicePdfBuffer(sale, settings, format);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${sale.invoiceNo}-${format}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

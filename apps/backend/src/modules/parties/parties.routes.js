const express = require('express');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { authenticate, requirePermission } = require('../../middleware/auth.middleware');
const { AppError } = require('../../middleware/error.middleware');

const suppliersRouter = express.Router();
const customersRouter = express.Router();

// ==========================================
// Suppliers
// ==========================================
suppliersRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const suppliers = await prisma.supplier.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: suppliers });
  } catch (err) {
    next(err);
  }
});

const supplierSchema = z.object({
  name: z.string().min(2),
  gstin: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  state: z.string().default('Maharashtra'),
  stateCode: z.string().default('27'),
  drugLicenseNo: z.string().optional().nullable(),
});

suppliersRouter.post('/', authenticate, requirePermission('PURCHASE_MANAGE'), async (req, res, next) => {
  try {
    const data = supplierSchema.parse(req.body);
    const created = await prisma.supplier.create({ data });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

const supplierPaymentSchema = z.object({
  amountPaise: z.number().int().positive(),
  paymentMode: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE']),
  purchaseId: z.number().int().positive().optional().nullable(),
  reference: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

suppliersRouter.post('/:id/payments', authenticate, requirePermission('PURCHASE_MANAGE'), async (req, res, next) => {
  try {
    const supplierId = Number(req.params.id);
    const data = supplierPaymentSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id: supplierId } });
      if (!supplier) throw new AppError('Supplier not found', 404);

      const payment = await tx.supplierPayment.create({
        data: {
          supplierId,
          purchaseId: data.purchaseId || null,
          amountPaise: data.amountPaise,
          paymentMode: data.paymentMode,
          reference: data.reference || null,
          notes: data.notes || null,
          createdById: req.user.id,
        },
      });

      const dec = Math.min(supplier.currentBalancePaise, data.amountPaise);
      await tx.supplier.update({
        where: { id: supplierId },
        data: { currentBalancePaise: { decrement: dec } },
      });

      if (data.purchaseId) {
        const pur = await tx.purchase.findUnique({ where: { id: data.purchaseId } });
        if (pur) {
          const newPaid = Math.min(pur.totalPaise, pur.paidPaise + data.amountPaise);
          await tx.purchase.update({
            where: { id: pur.id },
            data: {
              paidPaise: newPaid,
              paymentStatus: newPaid >= pur.totalPaise ? 'PAID' : 'PARTIAL',
            },
          });
        }
      }

      return payment;
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// Customers
// ==========================================
customersRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const customers = await prisma.customer.findMany({
      where: {
        isActive: true,
        ...(q
          ? {
              OR: [{ name: { contains: q } }, { phone: { contains: q } }],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: customers });
  } catch (err) {
    next(err);
  }
});

const customerSchema = z.object({
  name: z.string().min(2, 'Customer name is required'),
  phone: z.string().regex(/^[0-9]{10}$/, 'Phone number must be exactly 10 digits'),
  email: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  gstin: z.string().optional().nullable(),
  state: z.string().default('Tamil Nadu'),
  stateCode: z.string().default('33'),
  creditLimitPaise: z.number().int().min(0).default(0),
});

customersRouter.post('/', authenticate, async (req, res, next) => {
  try {
    const data = customerSchema.parse(req.body);
    const created = await prisma.customer.create({
      data: {
        ...data,
        phone: data.phone || null,
      },
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

const customerPaymentSchema = z.object({
  amountPaise: z.number().int().positive(),
  paymentMode: z.enum(['CASH', 'UPI', 'CARD']),
  reference: z.string().optional().nullable(),
});

customersRouter.post('/:id/payments', authenticate, async (req, res, next) => {
  try {
    const customerId = Number(req.params.id);
    const data = customerPaymentSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const cust = await tx.customer.findUnique({ where: { id: customerId } });
      if (!cust) throw new AppError('Customer not found', 404);

      const payment = await tx.payment.create({
        data: {
          customerId,
          paymentMode: data.paymentMode,
          amountPaise: data.amountPaise,
          reference: data.reference || null,
          createdById: req.user.id,
        },
      });

      const dec = Math.min(cust.currentCreditPaise, data.amountPaise);
      await tx.customer.update({
        where: { id: customerId },
        data: { currentCreditPaise: { decrement: dec } },
      });

      return payment;
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

module.exports = { suppliersRouter, customersRouter };

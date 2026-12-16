const express = require('express');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { authenticate, requirePermission } = require('../../middleware/auth.middleware');
const { AppError } = require('../../middleware/error.middleware');

const router = express.Router();

router.get('/dashboard', authenticate, async (req, res, next) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const settings = await prisma.shopSetting.findUnique({ where: { id: 1 } });
    const expiryHorizon = new Date(now.getTime() + (settings?.expiryAlertDays90 || 90) * 86400000);

    const [
      todaySales,
      todayPurchases,
      todayPayments,
      suppliers,
      medicines,
      expiringBatches,
      recentSales,
      recentPurchases,
      totalCustomers,
      monthSales,
    ] = await Promise.all([
      prisma.sale.findMany({
        where: { invoiceDate: { gte: startOfToday } },
        select: {
          totalPaise: true,
          subtotalPaise: true,
          items: { select: { costPricePaise: true, quantity: true } },
        },
      }),
      prisma.purchase.findMany({
        where: { invoiceDate: { gte: startOfToday } },
        select: { totalPaise: true },
      }),
      prisma.payment.findMany({
        where: { paymentDate: { gte: startOfToday } },
        select: { paymentMode: true, amountPaise: true },
      }),
      prisma.supplier.findMany({
        where: { isActive: true },
        select: { currentBalancePaise: true },
      }),
      prisma.medicine.findMany({
        where: { isActive: true },
        select: {
          minimumStock: true,
          batches: {
            where: { stockQty: { gt: 0 }, isBlocked: false, expiryDate: { gt: now } },
            select: { stockQty: true },
          },
        },
      }),
      prisma.medicineBatch.findMany({
        where: { stockQty: { gt: 0 }, expiryDate: { lte: expiryHorizon } },
        select: {
          id: true,
          batchNo: true,
          expiryDate: true,
          stockQty: true,
          medicine: { select: { name: true } },
        },
        orderBy: { expiryDate: 'asc' },
        take: 10,
      }),
      prisma.sale.findMany({
        orderBy: { id: 'desc' },
        take: 5,
        select: {
          id: true,
          invoiceNo: true,
          patientName: true,
          totalPaise: true,
          invoiceDate: true,
          customer: { select: { name: true } },
        },
      }),
      prisma.purchase.findMany({
        orderBy: { id: 'desc' },
        take: 3,
        select: {
          id: true,
          invoiceNo: true,
          totalPaise: true,
          invoiceDate: true,
          supplier: { select: { name: true } },
        },
      }),
      prisma.customer.count({ where: { isActive: true } }),
      prisma.sale.findMany({
        where: { invoiceDate: { gte: startOfMonth } },
        select: {
          invoiceDate: true,
          totalPaise: true,
          items: {
            select: {
              medicineId: true,
              quantity: true,
              lineTotalPaise: true,
              medicine: { select: { name: true } },
            },
          },
        },
      }),
    ]);

    const todaySalesTotalPaise = todaySales.reduce((s, x) => s + x.totalPaise, 0);
    const todayCostPaise = todaySales.reduce(
      (s, sale) => s + sale.items.reduce((is, item) => is + item.costPricePaise * item.quantity, 0),
      0
    );
    const todaySubtotalPaise = todaySales.reduce((s, x) => s + x.subtotalPaise, 0);
    const todayGrossProfitPaise = todaySubtotalPaise - todayCostPaise;

    const todayPurchaseTotalPaise = todayPurchases.reduce((s, x) => s + x.totalPaise, 0);
    const totalSupplierOutstandingPaise = suppliers.reduce((s, x) => s + x.currentBalancePaise, 0);

    const paymentBreakdown = { CASH: 0, UPI: 0, CARD: 0, CREDIT: 0 };
    for (const p of todayPayments) {
      if (paymentBreakdown[p.paymentMode] !== undefined) {
        paymentBreakdown[p.paymentMode] += p.amountPaise;
      }
    }

    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    for (const m of medicines) {
      const qty = m.batches.reduce((s, b) => s + b.stockQty, 0);
      if (qty === 0) outOfStockCount++;
      else if (qty < m.minimumStock) lowStockCount++;
      else inStockCount++;
    }

    const expiryAlerts = expiringBatches.map((b) => ({
      id: b.id,
      medicineName: b.medicine.name,
      batchNo: b.batchNo,
      expiryDate: b.expiryDate,
      stockQty: b.stockQty,
      daysLeft: Math.ceil((new Date(b.expiryDate) - now) / 86400000),
    }));

    // Top selling medicines this month
    const medMap = {};
    for (const s of monthSales) {
      for (const item of s.items) {
        if (!medMap[item.medicineId]) {
          medMap[item.medicineId] = {
            medicineId: item.medicineId,
            name: item.medicine.name,
            qtySold: 0,
            salesPaise: 0,
          };
        }
        medMap[item.medicineId].qtySold += item.quantity;
        medMap[item.medicineId].salesPaise += item.lineTotalPaise;
      }
    }
    const topSellingMedicines = Object.values(medMap)
      .sort((a, b) => b.salesPaise - a.salesPaise)
      .slice(0, 5);

    // Daily sales series for current month
    const dailyMap = {};
    for (const s of monthSales) {
      const key = new Date(s.invoiceDate).toISOString().slice(0, 10);
      dailyMap[key] = (dailyMap[key] || 0) + s.totalPaise;
    }
    const salesSeries = Object.entries(dailyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, totalPaise]) => ({ date, totalPaise }));

    res.json({
      success: true,
      data: {
        todaySalesTotalPaise,
        todayInvoiceCount: todaySales.length,
        todayPurchaseTotalPaise,
        todayGrossProfitPaise,
        totalSupplierOutstandingPaise,
        totalCustomers,
        lowStockCount: lowStockCount + outOfStockCount,
        expiryAlertCount: expiryAlerts.length,
        paymentBreakdown,
        stockSummary: {
          totalMedicines: medicines.length,
          inStockCount,
          lowStockCount,
          outOfStockCount,
        },
        expiryAlerts,
        topSellingMedicines,
        salesSeries,
        recentTransactions: [
          ...recentSales.map((s) => ({
            id: `S-${s.id}`,
            docNo: s.invoiceNo,
            type: 'Sale',
            party: s.customer?.name || s.patientName || 'Walk-in',
            amountPaise: s.totalPaise,
            date: s.invoiceDate,
          })),
          ...recentPurchases.map((p) => ({
            id: `P-${p.id}`,
            docNo: p.invoiceNo,
            type: 'Purchase',
            party: p.supplier.name,
            amountPaise: p.totalPaise,
            date: p.invoiceDate,
          })),
        ]
          .sort((a, b) => new Date(b.date) - new Date(a.date))
          .slice(0, 6),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/daily-sales', authenticate, requirePermission('REPORTS_VIEW'), async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(new Date().setHours(0, 0, 0, 0));
    const to = req.query.to ? new Date(req.query.to) : new Date();
    to.setHours(23, 59, 59, 999);

    const sales = await prisma.sale.findMany({
      where: { invoiceDate: { gte: from, lte: to } },
      include: {
        items: { include: { medicine: true, batch: true } },
        payments: true,
        customer: true,
      },
      orderBy: { invoiceDate: 'desc' },
    });

    const summary = sales.reduce(
      (acc, s) => {
        const cost = s.items.reduce((c, i) => c + i.costPricePaise * i.quantity, 0);
        acc.totalSalesPaise += s.totalPaise;
        acc.totalTaxablePaise += s.subtotalPaise;
        acc.totalGstPaise += s.cgstPaise + s.sgstPaise + s.igstPaise;
        acc.totalCostPaise += cost;
        acc.grossProfitPaise += s.subtotalPaise - cost;
        return acc;
      },
      {
        invoiceCount: sales.length,
        totalSalesPaise: 0,
        totalTaxablePaise: 0,
        totalGstPaise: 0,
        totalCostPaise: 0,
        grossProfitPaise: 0,
      }
    );

    res.json({ success: true, data: { summary, sales } });
  } catch (err) {
    next(err);
  }
});

router.get('/customer-orders', authenticate, async (req, res, next) => {
  try {
    const customerId = req.query.customerId ? Number(req.query.customerId) : undefined;
    const q = (req.query.q || '').trim();
    const sales = await prisma.sale.findMany({
      where: {
        ...(customerId ? { customerId } : {}),
        ...(q
          ? {
              OR: [
                { invoiceNo: { contains: q } },
                { patientName: { contains: q } },
                { customer: { name: { contains: q } } },
                { customer: { phone: { contains: q } } },
              ],
            }
          : {}),
      },
      include: {
        customer: true,
        items: { include: { medicine: true, batch: true } },
        payments: true,
      },
      orderBy: { invoiceDate: 'desc' },
      take: 150,
    });
    res.json({ success: true, data: sales });
  } catch (err) {
    next(err);
  }
});

router.get('/stock', authenticate, async (req, res, next) => {
  try {
    const batches = await prisma.medicineBatch.findMany({
      where: { stockQty: { gt: 0 } },
      include: { medicine: { include: { category: true } } },
      orderBy: { expiryDate: 'asc' },
    });

    let totalPurchaseValuePaise = 0;
    let totalMrpValuePaise = 0;
    let totalSellingValuePaise = 0;

    for (const b of batches) {
      totalPurchaseValuePaise += b.effectiveCostPaise * b.stockQty;
      totalMrpValuePaise += b.mrpPaise * b.stockQty;
      totalSellingValuePaise += b.sellingRatePaise * b.stockQty;
    }

    res.json({
      success: true,
      data: {
        summary: {
          batchCount: batches.length,
          totalPurchaseValuePaise,
          totalMrpValuePaise,
          totalSellingValuePaise,
        },
        batches,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/expiry', authenticate, async (req, res, next) => {
  try {
    const days = Number(req.query.days) || 90;
    const horizon = new Date(Date.now() + days * 86400000);
    const batches = await prisma.medicineBatch.findMany({
      where: { stockQty: { gt: 0 }, expiryDate: { lte: horizon } },
      include: { medicine: true },
      orderBy: { expiryDate: 'asc' },
    });
    res.json({ success: true, data: batches });
  } catch (err) {
    next(err);
  }
});

router.get('/gst', authenticate, requirePermission('REPORTS_VIEW'), async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const to = req.query.to ? new Date(req.query.to) : new Date();
    to.setHours(23, 59, 59, 999);

    const saleItems = await prisma.saleItem.findMany({
      where: { sale: { invoiceDate: { gte: from, lte: to } } },
      include: { medicine: true },
    });

    const hsnMap = {};
    for (const item of saleItems) {
      const key = `${item.medicine.hsnCode}_${item.gstRateBps}`;
      if (!hsnMap[key]) {
        hsnMap[key] = {
          hsnCode: item.medicine.hsnCode,
          gstRateBps: item.gstRateBps,
          quantity: 0,
          taxablePaise: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          totalTaxPaise: 0,
          totalAmountPaise: 0,
        };
      }
      hsnMap[key].quantity += item.quantity;
      hsnMap[key].taxablePaise += item.taxablePaise;
      hsnMap[key].cgstPaise += item.cgstPaise;
      hsnMap[key].sgstPaise += item.sgstPaise;
      hsnMap[key].igstPaise += item.igstPaise;
      hsnMap[key].totalTaxPaise += item.taxPaise;
      hsnMap[key].totalAmountPaise += item.lineTotalPaise;
    }

    res.json({ success: true, data: Object.values(hsnMap) });
  } catch (err) {
    next(err);
  }
});

// Cash Register & Expenses
router.get('/cash-register', authenticate, async (req, res, next) => {
  try {
    const registers = await prisma.cashRegister.findMany({
      include: {
        openedBy: { select: { fullName: true } },
        closedBy: { select: { fullName: true } },
        transactions: { orderBy: { id: 'desc' } },
      },
      orderBy: { id: 'desc' },
      take: 10,
    });
    res.json({ success: true, data: registers });
  } catch (err) {
    next(err);
  }
});

router.post('/cash-register/open', authenticate, async (req, res, next) => {
  try {
    const { openingBalancePaise } = z.object({ openingBalancePaise: z.number().int().min(0) }).parse(req.body);
    const existing = await prisma.cashRegister.findFirst({ where: { status: 'OPEN' } });
    if (existing) throw new AppError('A cash register session is already open', 400);

    const reg = await prisma.cashRegister.create({
      data: {
        openedById: req.user.id,
        openingBalancePaise,
      },
    });
    res.status(201).json({ success: true, data: reg });
  } catch (err) {
    next(err);
  }
});

router.post('/cash-register/close', authenticate, async (req, res, next) => {
  try {
    const { closingBalancePaise, notes } = z
      .object({ closingBalancePaise: z.number().int().min(0), notes: z.string().optional() })
      .parse(req.body);

    const openReg = await prisma.cashRegister.findFirst({
      where: { status: 'OPEN' },
      include: { transactions: true },
    });
    if (!openReg) throw new AppError('No open cash register found', 404);

    const netFlow = openReg.transactions.reduce(
      (s, t) => (t.type === 'INFLOW' ? s + t.amountPaise : s - t.amountPaise),
      0
    );
    const expectedBalancePaise = openReg.openingBalancePaise + netFlow;
    const discrepancyPaise = closingBalancePaise - expectedBalancePaise;

    const closed = await prisma.cashRegister.update({
      where: { id: openReg.id },
      data: {
        closedById: req.user.id,
        closedAt: new Date(),
        closingBalancePaise,
        expectedBalancePaise,
        discrepancyPaise,
        status: 'CLOSED',
        notes: notes || null,
      },
    });
    res.json({ success: true, data: closed });
  } catch (err) {
    next(err);
  }
});

router.get('/expenses', authenticate, async (req, res, next) => {
  try {
    const [expenses, categories] = await Promise.all([
      prisma.expense.findMany({
        include: { category: true, createdBy: { select: { fullName: true } } },
        orderBy: { expenseDate: 'desc' },
        take: 100,
      }),
      prisma.expenseCategory.findMany({ orderBy: { name: 'asc' } }),
    ]);
    res.json({ success: true, data: { expenses, categories } });
  } catch (err) {
    next(err);
  }
});

router.post('/expenses', authenticate, async (req, res, next) => {
  try {
    const data = z
      .object({
        categoryId: z.number().int().positive(),
        description: z.string().min(2),
        amountPaise: z.number().int().positive(),
        paymentMode: z.enum(['CASH', 'UPI', 'BANK_TRANSFER']).default('CASH'),
        reference: z.string().optional().nullable(),
      })
      .parse(req.body);

    const exp = await prisma.$transaction(async (tx) => {
      const created = await tx.expense.create({
        data: { ...data, createdById: req.user.id },
        include: { category: true },
      });

      if (data.paymentMode === 'CASH') {
        const openReg = await tx.cashRegister.findFirst({ where: { status: 'OPEN' } });
        if (openReg) {
          await tx.cashTransaction.create({
            data: {
              registerId: openReg.id,
              type: 'OUTFLOW',
              category: 'EXPENSE',
              amountPaise: data.amountPaise,
              referenceType: 'EXPENSE',
              referenceId: created.id,
              description: data.description,
              createdById: req.user.id,
            },
          });
        }
      }
      return created;
    });

    res.status(201).json({ success: true, data: exp });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

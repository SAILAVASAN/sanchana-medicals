import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { calculateLineGst } = require('../src/modules/gst/gst.service');
const { computeInvoiceRoundOff, rupeesToPaise, paiseToRupees } = require('../src/utils/money');
const { prisma, initDatabase } = require('../src/database/prisma');
const { createSaleInvoice } = require('../src/modules/billing/billing.service');

describe('GST & Money Arithmetic Engine', () => {
  it('calculates intra-state exclusive GST accurately in paise', () => {
    // 2 * ₹100 = ₹200 (20000 paise), 5% GST (500 bps) -> ₹10 tax (5 CGST + 5 SGST), ₹210 total
    const res = calculateLineGst({
      quantity: 2,
      unitPricePaise: 10000,
      discountPaise: 0,
      gstRateBps: 500,
      priceMode: 'EXCLUSIVE',
      supplyType: 'INTRA_STATE',
    });
    expect(res.taxablePaise).toBe(20000);
    expect(res.cgstPaise).toBe(500);
    expect(res.sgstPaise).toBe(500);
    expect(res.igstPaise).toBe(0);
    expect(res.taxPaise).toBe(1000);
    expect(res.lineTotalPaise).toBe(21000);
  });

  it('calculates inter-state IGST and applies discount before tax', () => {
    // 2 * ₹100 = ₹200 - ₹20 discount = ₹180 taxable, 12% IGST = ₹21.60
    const res = calculateLineGst({
      quantity: 2,
      unitPricePaise: 10000,
      discountPaise: 2000,
      gstRateBps: 1200,
      priceMode: 'EXCLUSIVE',
      supplyType: 'INTER_STATE',
    });
    expect(res.taxablePaise).toBe(18000);
    expect(res.igstPaise).toBe(2160);
    expect(res.cgstPaise).toBe(0);
    expect(res.sgstPaise).toBe(0);
    expect(res.lineTotalPaise).toBe(20160);
  });

  it('calculates GST-inclusive pricing cleanly', () => {
    // ₹210 inclusive at 5% GST -> ₹200 taxable + ₹10 tax
    const res = calculateLineGst({
      quantity: 2,
      unitPricePaise: 10500,
      discountPaise: 0,
      gstRateBps: 500,
      priceMode: 'INCLUSIVE',
      supplyType: 'INTRA_STATE',
    });
    expect(res.taxablePaise).toBe(20000);
    expect(res.taxPaise).toBe(1000);
    expect(res.lineTotalPaise).toBe(21000);
  });

  it('handles rupee conversion and round-off without float drift', () => {
    expect(rupeesToPaise(210.55)).toBe(21055);
    expect(paiseToRupees(21055)).toBe(210.55);
    const r = computeInvoiceRoundOff(21040);
    expect(r.roundedTotalPaise).toBe(21000);
    expect(r.roundOffPaise).toBe(-40);
  });
});

describe('Billing Engine, FEFO, Expiry Guard & Idempotency', () => {
  let adminUser;
  let dolo;
  let benadryl;
  let expiredBatch;

  beforeAll(async () => {
    await initDatabase();
    adminUser = await prisma.user.findUnique({ where: { username: 'admin' } });
    dolo = await prisma.medicine.findUnique({
      where: { barcode: '8901234567001' },
      include: { batches: { orderBy: { expiryDate: 'asc' } } },
    });
    benadryl = await prisma.medicine.findUnique({
      where: { barcode: '8901234567005' },
      include: { batches: { orderBy: { expiryDate: 'asc' } } },
    });
    expiredBatch = benadryl.batches.find((b) => b.batchNo === 'BEN99');
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects selling an expired batch', async () => {
    await expect(
      createSaleInvoice(
        {
          items: [{ medicineId: benadryl.id, batchId: expiredBatch.id, quantity: 1, discountPaise: 0 }],
          payments: [{ method: 'CASH', amountPaise: 13400 }],
        },
        adminUser
      )
    ).rejects.toThrow(/expired/i);
  });

  it('allocates earliest-expiring batch via FEFO and prevents duplicate invoices with idempotencyKey', async () => {
    const earliestBatch = dolo.batches[0]; // DL001
    const qtyBefore = earliestBatch.stockQty;
    const idemKey = `test-idem-${Date.now()}`;

    // Dolo 650: sellingRate = 3000 paise, GST = 5% (500 bps) -> 2 * 3000 = 6000 + 300 = 6300
    const sale1 = await createSaleInvoice(
      {
        idempotencyKey: idemKey,
        items: [{ medicineId: dolo.id, quantity: 2, discountPaise: 0 }],
        payments: [{ method: 'UPI', amountPaise: 6300, reference: 'UPI123' }],
      },
      adminUser
    );

    expect(sale1.invoiceNo).toMatch(/^INV-\d{4}-\d{5}$/);
    expect(sale1.items[0].batchId).toBe(earliestBatch.id);
    expect(sale1.totalPaise).toBe(6300);

    // Retry with same idempotencyKey -> returns exact same invoice, no double deduction
    const sale2 = await createSaleInvoice(
      {
        idempotencyKey: idemKey,
        items: [{ medicineId: dolo.id, quantity: 2, discountPaise: 0 }],
        payments: [{ method: 'UPI', amountPaise: 6300, reference: 'UPI123' }],
      },
      adminUser
    );
    expect(sale2.id).toBe(sale1.id);

    const freshBatch = await prisma.medicineBatch.findUnique({ where: { id: earliestBatch.id } });
    expect(freshBatch.stockQty).toBe(qtyBefore - 2);
  });
});

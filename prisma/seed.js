const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Medical Shop database...');

  // 1. Roles & Permissions
  const permissionsData = [
    { code: 'BILLING_CREATE', description: 'Create POS sales invoices' },
    { code: 'BILLING_OVERRIDE_BATCH', description: 'Override FEFO batch selection' },
    { code: 'MEDICINE_MANAGE', description: 'Create and edit medicine master' },
    { code: 'INVENTORY_ADJUST', description: 'Perform stock adjustments and block expired stock' },
    { code: 'PURCHASE_MANAGE', description: 'Create purchases and supplier payments' },
    { code: 'RETURNS_MANAGE', description: 'Process sales and purchase returns' },
    { code: 'REPORTS_VIEW', description: 'View financial, profit, and GST reports' },
    { code: 'SETTINGS_MANAGE', description: 'Manage shop settings, users, and backups' },
  ];

  const permissions = {};
  for (const p of permissionsData) {
    permissions[p.code] = await prisma.permission.upsert({
      where: { code: p.code },
      update: { description: p.description },
      create: p,
    });
  }

  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Full system administrator' },
  });
  const managerRole = await prisma.role.upsert({
    where: { name: 'MANAGER' },
    update: {},
    create: { name: 'MANAGER', description: 'Store manager' },
  });
  const cashierRole = await prisma.role.upsert({
    where: { name: 'CASHIER' },
    update: {},
    create: { name: 'CASHIER', description: 'POS billing cashier' },
  });

  const allPermIds = Object.values(permissions).map((p) => p.id);
  const managerPerms = [
    'BILLING_CREATE',
    'BILLING_OVERRIDE_BATCH',
    'MEDICINE_MANAGE',
    'INVENTORY_ADJUST',
    'PURCHASE_MANAGE',
    'RETURNS_MANAGE',
    'REPORTS_VIEW',
  ].map((c) => permissions[c].id);
  const cashierPerms = ['BILLING_CREATE', 'RETURNS_MANAGE'].map((c) => permissions[c].id);

  const assignPerms = async (roleId, permIds) => {
    for (const permissionId of permIds) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId } },
        update: {},
        create: { roleId, permissionId },
      });
    }
  };

  await assignPerms(adminRole.id, allPermIds);
  await assignPerms(managerRole.id, managerPerms);
  await assignPerms(cashierRole.id, cashierPerms);

  // 2. Users
  const adminHash = await bcrypt.hash('admin123', 10);
  const managerHash = await bcrypt.hash('manager123', 10);
  const cashierHash = await bcrypt.hash('cashier123', 10);

  const adminUser = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      fullName: 'Store Administrator',
      passwordHash: adminHash,
      roleId: adminRole.id,
    },
  });

  await prisma.user.upsert({
    where: { username: 'manager' },
    update: {},
    create: {
      username: 'manager',
      fullName: 'Pharmacy Manager',
      passwordHash: managerHash,
      roleId: managerRole.id,
    },
  });

  await prisma.user.upsert({
    where: { username: 'cashier' },
    update: {},
    create: {
      username: 'cashier',
      fullName: 'Counter Cashier',
      passwordHash: cashierHash,
      roleId: cashierRole.id,
    },
  });

  // 3. Shop Settings
  await prisma.shopSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      shopName: 'Sanchana Medicals & Lakshmi Clinic',
      address: '1/18B, Gudiyatham Road, Veppur, Next to Veppur Bus Stop, Vellore - 635803',
      state: 'Tamil Nadu',
      stateCode: '33',
      phone: '+91 9876543210',
      email: 'sanchana.medicals@gmail.com',
      gstin: '33AABCS1234D1Z5',
      drugLicenseNo: 'TN-VLR-2026-001234',
      pharmacistName: 'Dr. Gomathy Dhanasekaran',
      pharmacistRegNo: 'TN-PCI-45892',
      defaultLowStockThreshold: 20,
      expiryAlertDays30: 30,
      expiryAlertDays60: 60,
      expiryAlertDays90: 90,
      invoicePrefix: 'SMLC',
      thermalPaperWidthMm: 80,
    },
  });

  // 4. Tax Rates
  const taxRates = [
    { name: 'GST 0% (Exempt)', hsnCode: '3004', rateBps: 0, description: 'Essential / Exempt Medicines' },
    { name: 'GST 5%', hsnCode: '3004', rateBps: 500, description: 'Life-saving / 5% slab medicines' },
    { name: 'GST 12%', hsnCode: '3004', rateBps: 1200, description: 'Standard pharmaceutical formulations' },
    { name: 'GST 18%', hsnCode: '3005', rateBps: 1800, description: 'Surgical / Nutraceuticals / Cosmetics' },
    { name: 'GST 28%', hsnCode: '3304', rateBps: 2800, description: 'Luxury / 28% slab items' },
  ];
  for (const t of taxRates) {
    await prisma.taxRate.upsert({
      where: { name: t.name },
      update: {},
      create: t,
    });
  }

  // 5. Categories & Manufacturers
  const categoryNames = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Drops', 'Surgical', 'Inhaler'];
  const categories = {};
  for (const name of categoryNames) {
    categories[name] = await prisma.medicineCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  const mfgNames = ['Micro Labs', 'Cipla', 'Sun Pharma', 'Abbott', 'GSK', "Dr. Reddy's", 'Alkem'];
  const manufacturers = {};
  for (const name of mfgNames) {
    manufacturers[name] = await prisma.manufacturer.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 6. Expense Categories
  for (const name of ['Shop Rent', 'Electricity', 'Staff Salary', 'Packaging & Bags', 'Miscellaneous']) {
    await prisma.expenseCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 7. Suppliers & Customers
  const supplier1 = await prisma.supplier.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: 'Vellore Pharma Distributors',
      gstin: '33AAACA1234B1Z5',
      phone: '9840011223',
      email: 'orders@vellorepharma.in',
      address: '45, Katpadi Main Road, Vellore - 632004',
      state: 'Tamil Nadu',
      stateCode: '33',
      drugLicenseNo: 'TN-WH-998877',
      currentBalancePaise: 1500000, // ₹15,000
    },
  });

  await prisma.supplier.upsert({
    where: { id: 2 },
    update: {},
    create: {
      name: 'Chennai MedPlus Wholesale',
      gstin: '33AABCM5678C1Z9',
      phone: '9840044556',
      email: 'billing@chennaimedplus.in',
      address: '22, Nungambakkam High Road, Chennai - 600034',
      state: 'Tamil Nadu',
      stateCode: '33',
      drugLicenseNo: 'TN-WH-554433',
      currentBalancePaise: 0,
    },
  });

  await prisma.customer.upsert({
    where: { phone: '9999999999' },
    update: {},
    create: {
      name: 'Walk-in Customer',
      phone: '9999999999',
      state: 'Tamil Nadu',
      stateCode: '33',
      creditLimitPaise: 0,
    },
  });

  await prisma.customer.upsert({
    where: { phone: '9811223344' },
    update: {},
    create: {
      name: 'D. Bharath',
      phone: '9811223344',
      address: 'Veppur, Vellore - 635803',
      state: 'Tamil Nadu',
      stateCode: '33',
      creditLimitPaise: 500000, // ₹5,000
      currentCreditPaise: 0,
    },
  });

  // 8. Medicines & Batches
  const now = new Date();
  const addDays = (days) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const medicinesSeed = [
    {
      name: 'Dolo 650',
      genericName: 'Paracetamol 650mg',
      barcode: '8901234567001',
      manufacturerId: manufacturers['Micro Labs'].id,
      categoryId: categories['Tablet'].id,
      hsnCode: '3004',
      gstRateBps: 500,
      unit: 'Strip',
      packSize: '15 tablets',
      minimumStock: 30,
      rackNumber: 'A-01',
      scheduleType: 'OTC',
      prescriptionRequired: false,
      batches: [
        { batchNo: 'DL001', expiryDate: addDays(120), purchaseRatePaise: 2200, effectiveCostPaise: 2200, mrpPaise: 3400, sellingRatePaise: 3000, stockQty: 100 },
        { batchNo: 'DL002', expiryDate: addDays(240), purchaseRatePaise: 2300, effectiveCostPaise: 2300, mrpPaise: 3400, sellingRatePaise: 3100, stockQty: 200 },
        { batchNo: 'DL003', expiryDate: addDays(400), purchaseRatePaise: 2400, effectiveCostPaise: 2400, mrpPaise: 3500, sellingRatePaise: 3200, stockQty: 150 },
      ],
    },
    {
      name: 'Augmentin 625 Duo',
      genericName: 'Amoxycillin 500mg + Clavulanic Acid 125mg',
      barcode: '8901234567002',
      manufacturerId: manufacturers['GSK'].id,
      categoryId: categories['Tablet'].id,
      hsnCode: '3004',
      gstRateBps: 1200,
      unit: 'Strip',
      packSize: '10 tablets',
      minimumStock: 25,
      rackNumber: 'B-03',
      scheduleType: 'H',
      prescriptionRequired: true,
      batches: [
        { batchNo: 'AUG26A', expiryDate: addDays(25), purchaseRatePaise: 14500, effectiveCostPaise: 14500, mrpPaise: 20100, sellingRatePaise: 18500, stockQty: 40 }, // Near expiry (<30 days)
        { batchNo: 'AUG26B', expiryDate: addDays(300), purchaseRatePaise: 15000, effectiveCostPaise: 15000, mrpPaise: 20100, sellingRatePaise: 19000, stockQty: 80 },
      ],
    },
    {
      name: 'Pan 40',
      genericName: 'Pantoprazole 40mg',
      barcode: '8901234567003',
      manufacturerId: manufacturers['Alkem'].id,
      categoryId: categories['Tablet'].id,
      hsnCode: '3004',
      gstRateBps: 1200,
      unit: 'Strip',
      packSize: '15 tablets',
      minimumStock: 40,
      rackNumber: 'A-04',
      scheduleType: 'H',
      prescriptionRequired: false,
      batches: [
        { batchNo: 'PAN101', expiryDate: addDays(50), purchaseRatePaise: 9500, effectiveCostPaise: 9500, mrpPaise: 15500, sellingRatePaise: 13500, stockQty: 15 }, // Low stock (<40) & near expiry (<60)
      ],
    },
    {
      name: 'Azithral 500',
      genericName: 'Azithromycin 500mg',
      barcode: '8901234567004',
      manufacturerId: manufacturers['Cipla'].id,
      categoryId: categories['Tablet'].id,
      hsnCode: '3004',
      gstRateBps: 1200,
      unit: 'Strip',
      packSize: '5 tablets',
      minimumStock: 20,
      rackNumber: 'B-01',
      scheduleType: 'H1',
      prescriptionRequired: true,
      batches: [
        { batchNo: 'AZ501', expiryDate: addDays(200), purchaseRatePaise: 8200, effectiveCostPaise: 8200, mrpPaise: 11900, sellingRatePaise: 11000, stockQty: 60 },
      ],
    },
    {
      name: 'Benadryl Cough Formula',
      genericName: 'Diphenhydramine + Ammonium Chloride',
      barcode: '8901234567005',
      manufacturerId: manufacturers['Abbott'].id,
      categoryId: categories['Syrup'].id,
      hsnCode: '3004',
      gstRateBps: 1200,
      unit: 'Bottle',
      packSize: '150 ml',
      minimumStock: 15,
      rackNumber: 'C-02',
      scheduleType: 'OTC',
      prescriptionRequired: false,
      batches: [
        { batchNo: 'BEN99', expiryDate: addDays(-10), purchaseRatePaise: 8500, effectiveCostPaise: 8500, mrpPaise: 12900, sellingRatePaise: 12000, stockQty: 5 }, // Expired batch
        { batchNo: 'BEN100', expiryDate: addDays(250), purchaseRatePaise: 8800, effectiveCostPaise: 8800, mrpPaise: 12900, sellingRatePaise: 12200, stockQty: 30 },
      ],
    },
    {
      name: 'Betadine 10% Ointment',
      genericName: 'Povidone-Iodine 10%',
      barcode: '8901234567006',
      manufacturerId: manufacturers['Sun Pharma'].id,
      categoryId: categories['Ointment'].id,
      hsnCode: '3004',
      gstRateBps: 1200,
      unit: 'Tube',
      packSize: '20 gm',
      minimumStock: 20,
      rackNumber: 'D-01',
      scheduleType: 'OTC',
      prescriptionRequired: false,
      batches: [
        { batchNo: 'BET20', expiryDate: addDays(80), purchaseRatePaise: 7000, effectiveCostPaise: 7000, mrpPaise: 11500, sellingRatePaise: 10500, stockQty: 10 }, // Low stock (<20) & near expiry (<90)
      ],
    },
  ];

  for (const medData of medicinesSeed) {
    const { batches, ...medFields } = medData;
    const med = await prisma.medicine.upsert({
      where: { barcode: medFields.barcode },
      update: {},
      create: medFields,
    });

    for (const b of batches) {
      const existingBatch = await prisma.medicineBatch.findUnique({
        where: { medicineId_batchNo: { medicineId: med.id, batchNo: b.batchNo } },
      });
      if (!existingBatch) {
        const createdBatch = await prisma.medicineBatch.create({
          data: {
            medicineId: med.id,
            ...b,
          },
        });
        await prisma.stockLedger.create({
          data: {
            medicineId: med.id,
            batchId: createdBatch.id,
            transactionType: 'PURCHASE',
            referenceType: 'OPENING_SEED',
            quantityIn: b.stockQty,
            quantityOut: 0,
            balanceQty: b.stockQty,
            notes: 'Initial opening stock seed',
            createdById: adminUser.id,
          },
        });
      }
    }
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

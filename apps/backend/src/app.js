const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { errorHandler } = require('./middleware/error.middleware');

const authRoutes = require('./modules/auth/auth.routes');
const medicinesRoutes = require('./modules/medicines/medicines.routes');
const inventoryRoutes = require('./modules/inventory/inventory.routes');
const billingRoutes = require('./modules/billing/billing.routes');
const purchasesRoutes = require('./modules/purchases/purchases.routes');
const returnsRoutes = require('./modules/returns/returns.routes');
const { suppliersRouter, customersRouter } = require('./modules/parties/parties.routes');
const reportsRoutes = require('./modules/reports/reports.routes');
const settingsRoutes = require('./modules/settings/settings.routes');

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ success: true, status: 'ok', service: 'medishop-backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/medicines', medicinesRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/sales', billingRoutes);
app.use('/api/purchases', purchasesRoutes);
app.use('/api', returnsRoutes); // /api/sales-returns & /api/purchase-returns
app.use('/api/suppliers', suppliersRouter);
app.use('/api/customers', customersRouter);
app.use('/api/reports', reportsRoutes);
app.use('/api/settings', settingsRoutes);

app.use(errorHandler);

module.exports = app;

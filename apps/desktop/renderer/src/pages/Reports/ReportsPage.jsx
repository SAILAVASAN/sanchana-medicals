import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Tabs,
  Tab,
  Grid,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Chip,
  IconButton,
  Tooltip,
  InputAdornment,
} from '@mui/material';
import { Print, Receipt, Search } from '@mui/icons-material';
import api from '../../services/api';
import { formatDate, formatINR } from '../../utils/format';

export default function ReportsPage() {
  const [tab, setTab] = useState(0);
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [salesData, setSalesData] = useState({ summary: {}, sales: [] });
  const [stockData, setStockData] = useState({ summary: {}, batches: [] });
  const [expiryList, setExpiryList] = useState([]);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [custQuery, setCustQuery] = useState('');

  const loadSales = async () => {
    const res = await api.get(`/reports/daily-sales?from=${from}&to=${to}`);
    setSalesData(res.data.data || { summary: {}, sales: [] });
  };

  const loadCustomerOrders = async (q = custQuery) => {
    const res = await api.get(`/reports/customer-orders?q=${encodeURIComponent(q)}`);
    setCustomerOrders(res.data.data || []);
  };

  useEffect(() => {
    loadSales();
    loadCustomerOrders('');
    api.get('/reports/stock').then((r) => setStockData(r.data.data || { summary: {}, batches: [] }));
    api.get('/reports/expiry?days=90').then((r) => setExpiryList(r.data.data || []));
  }, []);

  const openPrintPdf = async (saleId, format) => {
    const res = await api.get(`/sales/${saleId}/print?format=${format}`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    window.open(url, '_blank');
  };

  return (
    <Box>
      <Paper elevation={0} sx={{ borderRadius: 3, border: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Sales & Profit Report" />
          <Tab label="Customer Bills & Orders" />
          <Tab label="Stock Valuation" />
          <Tab label="Expiry Report (90 Days)" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Box>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider', mb: 2, display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <TextField size="small" type="date" label="From" InputLabelProps={{ shrink: true }} value={from} onChange={(e) => setFrom(e.target.value)} />
            <TextField size="small" type="date" label="To" InputLabelProps={{ shrink: true }} value={to} onChange={(e) => setTo(e.target.value)} />
            <Button variant="contained" onClick={loadSales}>Filter</Button>
          </Paper>

          <Grid container spacing={2} sx={{ mb: 2 }}>
            {[
              { label: 'Invoices', val: salesData.summary.invoiceCount || 0 },
              { label: 'Total Sales', val: formatINR(salesData.summary.totalSalesPaise) },
              { label: 'Batch Cost (COGS)', val: formatINR(salesData.summary.totalCostPaise) },
              { label: 'Gross Profit', val: formatINR(salesData.summary.grossProfitPaise) },
            ].map((c) => (
              <Grid item xs={6} sm={3} key={c.label}>
                <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
                  <Typography variant="caption" color="text.secondary">{c.label}</Typography>
                  <Typography variant="h6" fontWeight={700}>{c.val}</Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          <Paper elevation={0} sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Invoice</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Customer</TableCell>
                    <TableCell>Medicines Ordered</TableCell>
                    <TableCell align="right">Total</TableCell>
                    <TableCell align="center">Bill</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {salesData.sales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell><b>{s.invoiceNo}</b></TableCell>
                      <TableCell>{formatDate(s.invoiceDate)}</TableCell>
                      <TableCell>
                        {s.customer?.name || s.patientName || 'Walk-in'}
                        {s.customer?.phone && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            {s.customer.phone}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        {(s.items || []).map((it) => (
                          <Chip
                            key={it.id}
                            size="small"
                            label={`${it.medicine?.name || 'Item'} ×${it.quantity}${it.isLoose ? ' (tab)' : ''}`}
                            sx={{ mr: 0.5, mb: 0.4 }}
                          />
                        ))}
                      </TableCell>
                      <TableCell align="right"><b>{formatINR(s.totalPaise)}</b></TableCell>
                      <TableCell align="center">
                        <Tooltip title="A4 Bill">
                          <IconButton size="small" color="primary" onClick={() => openPrintPdf(s.id, 'A4')}>
                            <Print fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="80mm Thermal">
                          <IconButton size="small" onClick={() => openPrintPdf(s.id, 'THERMAL')}>
                            <Receipt fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Box>
      )}

      {tab === 1 && (
        <Box>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider', mb: 2, display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Search by customer name, 10-digit phone, or invoice no..."
              value={custQuery}
              onChange={(e) => {
                setCustQuery(e.target.value);
                loadCustomerOrders(e.target.value);
              }}
              sx={{ width: 400 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search fontSize="small" color="action" />
                  </InputAdornment>
                ),
              }}
            />
          </Paper>

          <Paper elevation={0} sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Bill No</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Customer / Phone</TableCell>
                    <TableCell>Medicines Ordered</TableCell>
                    <TableCell align="right">Total</TableCell>
                    <TableCell align="center">Print Bill</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {customerOrders.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell><b>{s.invoiceNo}</b></TableCell>
                      <TableCell>{formatDate(s.invoiceDate)}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {s.customer?.name || s.patientName || 'Walk-in'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {s.customer?.phone || '-'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {(s.items || []).map((it) => (
                          <Chip
                            key={it.id}
                            size="small"
                            label={`${it.medicine?.name || 'Item'} (B:${it.batch?.batchNo || '-'}) ×${it.quantity}${it.isLoose ? ' tab' : ''}`}
                            sx={{ mr: 0.5, mb: 0.4 }}
                          />
                        ))}
                      </TableCell>
                      <TableCell align="right"><b>{formatINR(s.totalPaise)}</b></TableCell>
                      <TableCell align="center">
                        <Button size="small" variant="outlined" startIcon={<Print />} onClick={() => openPrintPdf(s.id, 'A4')}>
                          A4
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Box>
      )}

      {tab === 2 && (
        <Box>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={4}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary">Purchase Cost Value</Typography>
                <Typography variant="h6" fontWeight={700}>{formatINR(stockData.summary.totalPurchaseValuePaise)}</Typography>
              </Paper>
            </Grid>
            <Grid item xs={4}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary">Selling Value</Typography>
                <Typography variant="h6" fontWeight={700}>{formatINR(stockData.summary.totalSellingValuePaise)}</Typography>
              </Paper>
            </Grid>
            <Grid item xs={4}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary">MRP Value</Typography>
                <Typography variant="h6" fontWeight={700}>{formatINR(stockData.summary.totalMrpValuePaise)}</Typography>
              </Paper>
            </Grid>
          </Grid>
        </Box>
      )}

      {tab === 3 && (
        <Paper elevation={0} sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Medicine</TableCell>
                  <TableCell>Batch</TableCell>
                  <TableCell>Expiry Date</TableCell>
                  <TableCell align="right">Qty</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {expiryList.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell><b>{b.medicine.name}</b></TableCell>
                    <TableCell>{b.batchNo}</TableCell>
                    <TableCell><Chip size="small" label={formatDate(b.expiryDate)} color="warning" /></TableCell>
                    <TableCell align="right">{b.stockQty}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  );
}

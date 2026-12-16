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
} from '@mui/material';
import api from '../../services/api';
import { formatDate, formatINR } from '../../utils/format';

export default function ReportsPage() {
  const [tab, setTab] = useState(0);
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [salesData, setSalesData] = useState({ summary: {}, sales: [] });
  const [stockData, setStockData] = useState({ summary: {}, batches: [] });
  const [expiryList, setExpiryList] = useState([]);

  const loadSales = async () => {
    const res = await api.get(`/reports/daily-sales?from=${from}&to=${to}`);
    setSalesData(res.data.data || { summary: {}, sales: [] });
  };

  useEffect(() => {
    loadSales();
    api.get('/reports/stock').then((r) => setStockData(r.data.data || { summary: {}, batches: [] }));
    api.get('/reports/expiry?days=90').then((r) => setExpiryList(r.data.data || []));
  }, []);

  return (
    <Box>
      <Paper elevation={0} sx={{ borderRadius: 2.5, border: '1px solid #e6ecf5', mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Sales &amp; Profit Report" />
          <Tab label="Stock Valuation" />
          <Tab label="Expiry Report (90 Days)" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Box>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: '1px solid #e6ecf5', mb: 2, display: 'flex', gap: 1.5, alignItems: 'center' }}>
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
                <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: '1px solid #e6ecf5' }}>
                  <Typography variant="caption" color="text.secondary">{c.label}</Typography>
                  <Typography variant="h6" fontWeight={700}>{c.val}</Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          <Paper elevation={0} sx={{ borderRadius: 2.5, border: '1px solid #e6ecf5' }}>
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell><b>Invoice</b></TableCell>
                    <TableCell><b>Date</b></TableCell>
                    <TableCell><b>Customer</b></TableCell>
                    <TableCell align="right"><b>Taxable</b></TableCell>
                    <TableCell align="right"><b>GST</b></TableCell>
                    <TableCell align="right"><b>Total</b></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {salesData.sales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell><b>{s.invoiceNo}</b></TableCell>
                      <TableCell>{formatDate(s.invoiceDate)}</TableCell>
                      <TableCell>{s.customer?.name || s.patientName || 'Walk-in'}</TableCell>
                      <TableCell align="right">{formatINR(s.subtotalPaise)}</TableCell>
                      <TableCell align="right">{formatINR(s.cgstPaise + s.sgstPaise + s.igstPaise)}</TableCell>
                      <TableCell align="right"><b>{formatINR(s.totalPaise)}</b></TableCell>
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
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={4}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: '1px solid #e6ecf5' }}>
                <Typography variant="caption" color="text.secondary">Purchase Cost Value</Typography>
                <Typography variant="h6" fontWeight={700}>{formatINR(stockData.summary.totalPurchaseValuePaise)}</Typography>
              </Paper>
            </Grid>
            <Grid item xs={4}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: '1px solid #e6ecf5' }}>
                <Typography variant="caption" color="text.secondary">Selling Value</Typography>
                <Typography variant="h6" fontWeight={700}>{formatINR(stockData.summary.totalSellingValuePaise)}</Typography>
              </Paper>
            </Grid>
            <Grid item xs={4}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: '1px solid #e6ecf5' }}>
                <Typography variant="caption" color="text.secondary">MRP Value</Typography>
                <Typography variant="h6" fontWeight={700}>{formatINR(stockData.summary.totalMrpValuePaise)}</Typography>
              </Paper>
            </Grid>
          </Grid>
        </Box>
      )}

      {tab === 2 && (
        <Paper elevation={0} sx={{ borderRadius: 2.5, border: '1px solid #e6ecf5' }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell><b>Medicine</b></TableCell>
                  <TableCell><b>Batch</b></TableCell>
                  <TableCell><b>Expiry Date</b></TableCell>
                  <TableCell align="right"><b>Qty</b></TableCell>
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

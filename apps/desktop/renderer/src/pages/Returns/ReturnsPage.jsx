import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Tabs,
  Tab,
  Typography,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Checkbox,
  FormControlLabel,
  Alert,
  Chip,
} from '@mui/material';
import api from '../../services/api';
import { formatDate, formatINR } from '../../utils/format';

export default function ReturnsPage() {
  const [tab, setTab] = useState(0);
  const [sales, setSales] = useState([]);
  const [selectedSaleId, setSelectedSaleId] = useState('');
  const [selectedSale, setSelectedSale] = useState(null);
  const [returnQtys, setReturnQtys] = useState({});
  const [resalableMap, setResalableMap] = useState({});
  const [reason, setReason] = useState('');
  const [refundMode, setRefundMode] = useState('CASH');
  const [salesReturns, setSalesReturns] = useState([]);
  const [purchaseReturns, setPurchaseReturns] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    const [sRes, srRes, prRes] = await Promise.all([
      api.get('/sales'),
      api.get('/sales-returns'),
      api.get('/purchase-returns'),
    ]);
    setSales(sRes.data.data || []);
    setSalesReturns(srRes.data.data || []);
    setPurchaseReturns(prRes.data.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSelectSale = async (saleId) => {
    setSelectedSaleId(saleId);
    if (!saleId) {
      setSelectedSale(null);
      return;
    }
    const res = await api.get(`/sales/${saleId}`);
    setSelectedSale(res.data.data);
    setReturnQtys({});
    setResalableMap({});
  };

  const submitSalesReturn = async () => {
    try {
      setError('');
      const items = Object.entries(returnQtys)
        .filter(([, qty]) => Number(qty) > 0)
        .map(([saleItemId, qty]) => ({
          saleItemId: Number(saleItemId),
          quantity: Number(qty),
          isResalable: resalableMap[saleItemId] !== false,
        }));
      if (items.length === 0) {
        setError('Enter return quantity for at least one item');
        return;
      }
      await api.post('/sales-returns', {
        saleId: Number(selectedSaleId),
        reason,
        refundMode,
        items,
      });
      setSuccess('Sales return & credit note recorded!');
      setSelectedSaleId('');
      setSelectedSale(null);
      setReason('');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to process return');
    }
  };

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label={`Sales Returns (${salesReturns.length})`} />
          <Tab label={`Purchase Returns (${purchaseReturns.length})`} />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Box>
          <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, border: 1, borderColor: 'divider', mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
              Create Customer Sales Return (Credit Note)
            </Typography>
            <Grid container spacing={1.5} sx={{ mb: 2 }}>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Select Original Invoice</InputLabel>
                  <Select
                    label="Select Original Invoice"
                    value={selectedSaleId}
                    onChange={(e) => handleSelectSale(e.target.value)}
                  >
                    {sales.map((s) => (
                      <MenuItem key={s.id} value={s.id}>
                        {s.invoiceNo} — {formatINR(s.totalPaise)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth size="small" label="Return Reason *" value={reason} onChange={(e) => setReason(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Refund Mode</InputLabel>
                  <Select label="Refund Mode" value={refundMode} onChange={(e) => setRefundMode(e.target.value)}>
                    <MenuItem value="CASH">Cash Refund</MenuItem>
                    <MenuItem value="UPI">UPI Refund</MenuItem>
                    <MenuItem value="CREDIT_ADJUST">Adjust Customer Credit</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            {selectedSale && (
              <Box>
                <Table size="small" sx={{ mb: 2 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell><b>Medicine</b></TableCell>
                      <TableCell><b>Batch</b></TableCell>
                      <TableCell align="right"><b>Sold Qty</b></TableCell>
                      <TableCell align="center"><b>Return Qty</b></TableCell>
                      <TableCell><b>Resalable?</b></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedSale.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{item.medicine.name}</TableCell>
                        <TableCell>{item.batch.batchNo}</TableCell>
                        <TableCell align="right">{item.quantity}</TableCell>
                        <TableCell align="center">
                          <TextField
                            type="number"
                            size="small"
                            value={returnQtys[item.id] || ''}
                            onChange={(e) => setReturnQtys({ ...returnQtys, [item.id]: e.target.value })}
                            inputProps={{ min: 0, max: item.quantity, style: { width: 64 } }}
                          />
                        </TableCell>
                        <TableCell>
                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={resalableMap[item.id] !== false}
                                onChange={(e) => setResalableMap({ ...resalableMap, [item.id]: e.target.checked })}
                              />
                            }
                            label="Good Stock"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Button variant="contained" disabled={!reason} onClick={submitSalesReturn}>
                  Issue Credit Note
                </Button>
              </Box>
            )}
          </Paper>

          <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell><b>Credit Note</b></TableCell>
                    <TableCell><b>Original Invoice</b></TableCell>
                    <TableCell><b>Date</b></TableCell>
                    <TableCell><b>Reason</b></TableCell>
                    <TableCell><b>Refund Mode</b></TableCell>
                    <TableCell align="right"><b>Amount</b></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {salesReturns.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell><b>{r.creditNoteNo}</b></TableCell>
                      <TableCell>{r.sale.invoiceNo}</TableCell>
                      <TableCell>{formatDate(r.returnDate)}</TableCell>
                      <TableCell>{r.reason}</TableCell>
                      <TableCell><Chip label={r.refundMode} size="small" /></TableCell>
                      <TableCell align="right"><b>{formatINR(r.totalPaise)}</b></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Box>
      )}

      {tab === 1 && (
        <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell><b>Return No</b></TableCell>
                  <TableCell><b>Purchase Inv</b></TableCell>
                  <TableCell><b>Supplier</b></TableCell>
                  <TableCell><b>Date</b></TableCell>
                  <TableCell><b>Reason</b></TableCell>
                  <TableCell align="right"><b>Amount</b></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {purchaseReturns.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell><b>{r.returnNo}</b></TableCell>
                    <TableCell>{r.purchase.invoiceNo}</TableCell>
                    <TableCell>{r.supplier.name}</TableCell>
                    <TableCell>{formatDate(r.returnDate)}</TableCell>
                    <TableCell>{r.reason}</TableCell>
                    <TableCell align="right"><b>{formatINR(r.totalPaise)}</b></TableCell>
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

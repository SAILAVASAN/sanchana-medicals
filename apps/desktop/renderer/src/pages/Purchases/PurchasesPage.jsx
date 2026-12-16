import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Grid,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  Chip,
} from '@mui/material';
import { Add } from '@mui/icons-material';
import api from '../../services/api';
import { formatDate, formatINR, rupeesToPaise } from '../../utils/format';

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paidRupees, setPaidRupees] = useState('0');
  const [line, setLine] = useState({
    medicineId: '',
    batchNo: '',
    expiryDate: '',
    quantity: 10,
    freeQty: 0,
    rate: '',
    mrp: '',
    sellingRate: '',
  });
  const [cart, setCart] = useState([]);

  const load = async () => {
    const [pRes, sRes, mRes] = await Promise.all([
      api.get('/purchases'),
      api.get('/suppliers'),
      api.get('/medicines'),
    ]);
    setPurchases(pRes.data.data || []);
    setSuppliers(sRes.data.data || []);
    setMedicines(mRes.data.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const addLine = () => {
    if (!line.medicineId || !line.batchNo || !line.expiryDate || !line.rate || !line.mrp || !line.sellingRate) {
      setError('Fill all medicine batch & price fields');
      return;
    }
    const med = medicines.find((m) => m.id === Number(line.medicineId));
    setCart([
      ...cart,
      {
        medicineId: Number(line.medicineId),
        medicineName: med?.name || '',
        batchNo: line.batchNo,
        expiryDate: line.expiryDate,
        quantity: Number(line.quantity),
        freeQty: Number(line.freeQty || 0),
        ratePaise: rupeesToPaise(line.rate),
        mrpPaise: rupeesToPaise(line.mrp),
        sellingRatePaise: rupeesToPaise(line.sellingRate),
      },
    ]);
    setLine({ medicineId: '', batchNo: '', expiryDate: '', quantity: 10, freeQty: 0, rate: '', mrp: '', sellingRate: '' });
    setError('');
  };

  const submitPurchase = async () => {
    try {
      setError('');
      await api.post('/purchases', {
        supplierId: Number(supplierId),
        supplierInvoiceNo,
        invoiceDate,
        paidPaise: rupeesToPaise(paidRupees),
        items: cart,
      });
      setCart([]);
      setSupplierInvoiceNo('');
      setPaidRupees('0');
      setSuccess('Purchase invoice saved and batch stock updated!');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save purchase');
    }
  };

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, border: '1px solid #e6ecf5', mb: 2.5 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
          New Supplier Purchase Entry
        </Typography>
        <Grid container spacing={1.5} sx={{ mb: 2 }}>
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Supplier *</InputLabel>
              <Select label="Supplier *" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                {suppliers.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField fullWidth size="small" label="Supplier Invoice No *" value={supplierInvoiceNo} onChange={(e) => setSupplierInvoiceNo(e.target.value)} />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField fullWidth size="small" type="date" label="Invoice Date" InputLabelProps={{ shrink: true }} value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField fullWidth size="small" type="number" label="Paid Now (₹)" value={paidRupees} onChange={(e) => setPaidRupees(e.target.value)} />
          </Grid>
        </Grid>

        <Grid container spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <Grid item xs={12} sm={2.5}>
            <FormControl fullWidth size="small">
              <InputLabel>Medicine</InputLabel>
              <Select label="Medicine" value={line.medicineId} onChange={(e) => setLine({ ...line, medicineId: e.target.value })}>
                {medicines.map((m) => <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={1.5}>
            <TextField fullWidth size="small" label="Batch No" value={line.batchNo} onChange={(e) => setLine({ ...line, batchNo: e.target.value })} />
          </Grid>
          <Grid item xs={6} sm={1.8}>
            <TextField fullWidth size="small" type="date" label="Expiry" InputLabelProps={{ shrink: true }} value={line.expiryDate} onChange={(e) => setLine({ ...line, expiryDate: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1}>
            <TextField fullWidth size="small" type="number" label="Qty" value={line.quantity} onChange={(e) => setLine({ ...line, quantity: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1}>
            <TextField fullWidth size="small" type="number" label="Free" value={line.freeQty} onChange={(e) => setLine({ ...line, freeQty: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1.2}>
            <TextField fullWidth size="small" type="number" label="Pur Rate" value={line.rate} onChange={(e) => setLine({ ...line, rate: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1}>
            <TextField fullWidth size="small" type="number" label="MRP" value={line.mrp} onChange={(e) => setLine({ ...line, mrp: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1}>
            <TextField fullWidth size="small" type="number" label="Sell" value={line.sellingRate} onChange={(e) => setLine({ ...line, sellingRate: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1}>
            <Button fullWidth variant="outlined" startIcon={<Add />} onClick={addLine}>Add</Button>
          </Grid>
        </Grid>

        {cart.length > 0 && (
          <Box sx={{ mb: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell><b>Medicine</b></TableCell>
                  <TableCell><b>Batch</b></TableCell>
                  <TableCell><b>Expiry</b></TableCell>
                  <TableCell align="right"><b>Qty + Free</b></TableCell>
                  <TableCell align="right"><b>Rate</b></TableCell>
                  <TableCell align="right"><b>MRP</b></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {cart.map((c, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{c.medicineName}</TableCell>
                    <TableCell>{c.batchNo}</TableCell>
                    <TableCell>{c.expiryDate}</TableCell>
                    <TableCell align="right">{c.quantity} + {c.freeQty}</TableCell>
                    <TableCell align="right">{formatINR(c.ratePaise)}</TableCell>
                    <TableCell align="right">{formatINR(c.mrpPaise)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Button
              variant="contained"
              sx={{ mt: 1.5 }}
              disabled={!supplierId || !supplierInvoiceNo}
              onClick={submitPurchase}
            >
              Save Purchase Invoice
            </Button>
          </Box>
        )}
      </Paper>

      <Paper elevation={0} sx={{ borderRadius: 2.5, border: '1px solid #e6ecf5' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell><b>Pur No</b></TableCell>
                <TableCell><b>Supplier</b></TableCell>
                <TableCell><b>Sup. Inv</b></TableCell>
                <TableCell><b>Date</b></TableCell>
                <TableCell align="right"><b>Total</b></TableCell>
                <TableCell align="right"><b>Paid</b></TableCell>
                <TableCell><b>Status</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {purchases.map((p) => (
                <TableRow key={p.id}>
                  <TableCell><b>{p.invoiceNo}</b></TableCell>
                  <TableCell>{p.supplier.name}</TableCell>
                  <TableCell>{p.supplierInvoiceNo}</TableCell>
                  <TableCell>{formatDate(p.invoiceDate)}</TableCell>
                  <TableCell align="right"><b>{formatINR(p.totalPaise)}</b></TableCell>
                  <TableCell align="right">{formatINR(p.paidPaise)}</TableCell>
                  <TableCell><Chip label={p.paymentStatus} size="small" color={p.paymentStatus === 'PAID' ? 'success' : 'warning'} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}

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
  Autocomplete,
  Divider,
} from '@mui/material';
import { Add, Delete, Save } from '@mui/icons-material';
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
  const [selectedMed, setSelectedMed] = useState(null);
  const [line, setLine] = useState({
    batchNo: '',
    expiryDate: '',
    hsnCode: '3004',
    quantity: 10,
    freeQty: 0,
    discountPct: 0,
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

  const qtyNum = Number(line.quantity || 0);
  const freeNum = Number(line.freeQty || 0);
  const totalUnits = qtyNum + freeNum;
  const ratePaise = rupeesToPaise(line.rate);
  const discPct = Math.min(100, Math.max(0, Number(line.discountPct || 0)));
  const grossPaise = qtyNum * ratePaise;
  const lineDiscountPaise = Math.round((grossPaise * discPct) / 100);
  const taxablePaise = Math.max(0, grossPaise - lineDiscountPaise);
  const effectiveCostPaise = totalUnits > 0 ? Math.round(taxablePaise / totalUnits) : 0;
  const sellPaise = rupeesToPaise(line.sellingRate);
  const estProfitPerUnit = sellPaise > 0 && effectiveCostPaise > 0 ? sellPaise - effectiveCostPaise : 0;

  const addLine = () => {
    if (!selectedMed || !line.batchNo || !line.expiryDate || !line.rate || !line.mrp || !line.sellingRate) {
      setError('Select medicine and fill batch, expiry, purchase rate, MRP & selling price');
      return;
    }
    const gstPaise = Math.round((taxablePaise * (selectedMed.gstRateBps || 0)) / 10000);
    setCart([
      ...cart,
      {
        medicineId: selectedMed.id,
        medicineName: selectedMed.name,
        hsnCode: line.hsnCode || selectedMed.hsnCode || '3004',
        gstRateBps: selectedMed.gstRateBps,
        batchNo: line.batchNo,
        expiryDate: line.expiryDate,
        quantity: qtyNum,
        freeQty: freeNum,
        ratePaise,
        discountPaise: lineDiscountPaise,
        mrpPaise: rupeesToPaise(line.mrp),
        sellingRatePaise: sellPaise,
        effectiveCostPaise,
        lineTotalPaise: taxablePaise + gstPaise,
      },
    ]);
    setSelectedMed(null);
    setLine({ batchNo: '', expiryDate: '', hsnCode: '3004', quantity: 10, freeQty: 0, discountPct: 0, rate: '', mrp: '', sellingRate: '' });
    setError('');
  };

  const cartTotalPaise = Math.round(cart.reduce((s, c) => s + c.lineTotalPaise, 0) / 100) * 100;

  const submitPurchase = async () => {
    try {
      setError('');
      await api.post('/purchases', {
        supplierId: Number(supplierId),
        supplierInvoiceNo,
        invoiceDate,
        paidPaise: rupeesToPaise(paidRupees),
        items: cart.map((c) => ({
          medicineId: c.medicineId,
          batchNo: c.batchNo,
          expiryDate: c.expiryDate,
          quantity: c.quantity,
          freeQty: c.freeQty,
          ratePaise: c.ratePaise,
          mrpPaise: c.mrpPaise,
          sellingRatePaise: c.sellingRatePaise,
          discountPaise: c.discountPaise,
        })),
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

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'divider', mb: 2.5 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
          New Supplier Purchase &amp; Stock Entry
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

        <Divider sx={{ my: 1.5 }} />

        <Grid container spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
          <Grid item xs={12} sm={4}>
            <Autocomplete
              size="small"
              options={medicines}
              getOptionLabel={(m) => `${m.name} (${m.packSize} • GST ${(m.gstRateBps / 100).toFixed(0)}%)`}
              value={selectedMed}
              onChange={(_, val) => {
                setSelectedMed(val);
                if (val) {
                  setLine((prev) => ({ ...prev, hsnCode: val.hsnCode || '3004' }));
                }
              }}
              renderInput={(params) => <TextField {...params} label="Search Medicine *" />}
            />
          </Grid>
          <Grid item xs={6} sm={2}>
            <TextField fullWidth size="small" label="Batch No *" value={line.batchNo} onChange={(e) => setLine({ ...line, batchNo: e.target.value })} />
          </Grid>
          <Grid item xs={6} sm={2}>
            <TextField fullWidth size="small" type="date" label="Expiry *" InputLabelProps={{ shrink: true }} value={line.expiryDate} onChange={(e) => setLine({ ...line, expiryDate: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1.3}>
            <TextField fullWidth size="small" label="HSN Code" value={line.hsnCode} onChange={(e) => setLine({ ...line, hsnCode: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1.3}>
            <TextField fullWidth size="small" type="number" label="Paid Qty *" value={line.quantity} onChange={(e) => setLine({ ...line, quantity: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={1.4}>
            <TextField fullWidth size="small" type="number" label="Free Qty" value={line.freeQty} onChange={(e) => setLine({ ...line, freeQty: e.target.value })} />
          </Grid>

          <Grid item xs={4} sm={2}>
            <TextField fullWidth size="small" type="number" label="Purchase Rate (₹) *" value={line.rate} onChange={(e) => setLine({ ...line, rate: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={2}>
            <TextField fullWidth size="small" type="number" label="Discount %" value={line.discountPct} onChange={(e) => setLine({ ...line, discountPct: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={2}>
            <TextField fullWidth size="small" type="number" label="MRP (₹) *" value={line.mrp} onChange={(e) => setLine({ ...line, mrp: e.target.value })} />
          </Grid>
          <Grid item xs={4} sm={2}>
            <TextField fullWidth size="small" type="number" label="Selling Price (₹) *" value={line.sellingRate} onChange={(e) => setLine({ ...line, sellingRate: e.target.value })} />
          </Grid>
          <Grid item xs={8} sm={2}>
            <Box sx={{ p: 0.9, borderRadius: 1.5, bgcolor: 'action.hover', textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary" display="block">
                Total Stock: <b>{totalUnits}</b> • Profit/Unit: <b style={{ color: estProfitPerUnit >= 0 ? '#16a34a' : '#dc2626' }}>{formatINR(estProfitPerUnit)}</b>
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={12} sm={2}>
            <Button fullWidth variant="outlined" startIcon={<Add />} onClick={addLine} sx={{ py: 0.9 }}>
              Add Item
            </Button>
          </Grid>
        </Grid>

        {cart.length > 0 && (
          <Box sx={{ mt: 2 }}>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell>Medicine</TableCell>
                  <TableCell>HSN</TableCell>
                  <TableCell>Batch</TableCell>
                  <TableCell>Expiry</TableCell>
                  <TableCell align="right">Qty + Free</TableCell>
                  <TableCell align="right">Pur Rate</TableCell>
                  <TableCell align="right">Eff. Cost</TableCell>
                  <TableCell align="right">MRP</TableCell>
                  <TableCell align="right">Line Total (incl. GST)</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {cart.map((c, idx) => (
                  <TableRow key={idx}>
                    <TableCell><b>{c.medicineName}</b></TableCell>
                    <TableCell>{c.hsnCode}</TableCell>
                    <TableCell>{c.batchNo}</TableCell>
                    <TableCell>{c.expiryDate}</TableCell>
                    <TableCell align="right">{c.quantity} + {c.freeQty}</TableCell>
                    <TableCell align="right">{formatINR(c.ratePaise)}</TableCell>
                    <TableCell align="right">{formatINR(c.effectiveCostPaise)}</TableCell>
                    <TableCell align="right">{formatINR(c.mrpPaise)}</TableCell>
                    <TableCell align="right"><b>{formatINR(c.lineTotalPaise)}</b></TableCell>
                    <TableCell align="center">
                      <Button size="small" color="error" onClick={() => setCart(cart.filter((_, i) => i !== idx))}>
                        <Delete fontSize="small" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Invoice Total: {formatINR(cartTotalPaise)}
              </Typography>
              <Button
                variant="contained"
                startIcon={<Save />}
                disabled={!supplierId || !supplierInvoiceNo}
                onClick={submitPurchase}
              >
                Save Purchase &amp; Update Stock
              </Button>
            </Box>
          </Box>
        )}
      </Paper>

      <Paper elevation={0} sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell>Pur No</TableCell>
                <TableCell>Supplier</TableCell>
                <TableCell>Sup. Inv</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell align="right">Paid</TableCell>
                <TableCell>Status</TableCell>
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

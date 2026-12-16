import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { Add, Payment } from '@mui/icons-material';
import api from '../../services/api';
import { formatINR, rupeesToPaise } from '../../utils/format';

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [openAdd, setOpenAdd] = useState(false);
  const [payTarget, setPayTarget] = useState(null);
  const [form, setForm] = useState({ name: '', gstin: '', phone: '', address: '', drugLicenseNo: '' });
  const [payForm, setPayForm] = useState({ amount: '', paymentMode: 'UPI', reference: '' });

  const load = async () => {
    const res = await api.get('/suppliers');
    setSuppliers(res.data.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const saveSupplier = async () => {
    await api.post('/suppliers', form);
    setOpenAdd(false);
    setForm({ name: '', gstin: '', phone: '', address: '', drugLicenseNo: '' });
    load();
  };

  const submitPayment = async () => {
    await api.post(`/suppliers/${payTarget.id}/payments`, {
      amountPaise: rupeesToPaise(payForm.amount),
      paymentMode: payForm.paymentMode,
      reference: payForm.reference || null,
    });
    setPayTarget(null);
    setPayForm({ amount: '', paymentMode: 'UPI', reference: '' });
    load();
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button variant="contained" startIcon={<Add />} onClick={() => setOpenAdd(true)}>
          Add Supplier
        </Button>
      </Box>

      <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell><b>Supplier Name</b></TableCell>
                <TableCell><b>GSTIN</b></TableCell>
                <TableCell><b>Phone</b></TableCell>
                <TableCell><b>DL No</b></TableCell>
                <TableCell align="right"><b>Outstanding</b></TableCell>
                <TableCell><b>Action</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {suppliers.map((s) => (
                <TableRow key={s.id}>
                  <TableCell><b>{s.name}</b></TableCell>
                  <TableCell>{s.gstin || '-'}</TableCell>
                  <TableCell>{s.phone || '-'}</TableCell>
                  <TableCell>{s.drugLicenseNo || '-'}</TableCell>
                  <TableCell align="right">
                    <Chip
                      size="small"
                      label={formatINR(s.currentBalancePaise)}
                      color={s.currentBalancePaise > 0 ? 'warning' : 'success'}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Payment />}
                      disabled={s.currentBalancePaise <= 0}
                      onClick={() => setPayTarget(s)}
                    >
                      Pay
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Distributor / Supplier</DialogTitle>
        <DialogContent>
          <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
            <Grid item xs={12}><TextField fullWidth size="small" label="Supplier Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Grid>
            <Grid item xs={6}><TextField fullWidth size="small" label="GSTIN" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></Grid>
            <Grid item xs={6}><TextField fullWidth size="small" label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Grid>
            <Grid item xs={6}><TextField fullWidth size="small" label="Drug License No" value={form.drugLicenseNo} onChange={(e) => setForm({ ...form, drugLicenseNo: e.target.value })} /></Grid>
            <Grid item xs={6}><TextField fullWidth size="small" label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveSupplier} disabled={!form.name}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(payTarget)} onClose={() => setPayTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Record Payment — {payTarget?.name}</DialogTitle>
        <DialogContent>
          <TextField fullWidth size="small" type="number" label="Amount (₹)" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} sx={{ mt: 1, mb: 1.5 }} />
          <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
            <InputLabel>Mode</InputLabel>
            <Select label="Mode" value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}>
              <MenuItem value="CASH">Cash</MenuItem>
              <MenuItem value="UPI">UPI</MenuItem>
              <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
              <MenuItem value="CHEQUE">Cheque</MenuItem>
            </Select>
          </FormControl>
          <TextField fullWidth size="small" label="Reference No" value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPayTarget(null)}>Cancel</Button>
          <Button variant="contained" onClick={submitPayment} disabled={!payForm.amount}>Record</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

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
  InputAdornment,
  Alert,
} from '@mui/material';
import { Add, Search } from '@mui/icons-material';
import api from '../../services/api';
import { formatINR, rupeesToPaise } from '../../utils/format';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [q, setQ] = useState('');
  const [openAdd, setOpenAdd] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', address: '', gstin: '', creditLimit: '0' });

  const load = async (query = q) => {
    const res = await api.get(`/customers?q=${encodeURIComponent(query)}`);
    setCustomers(res.data.data || []);
  };

  useEffect(() => {
    load('');
  }, []);

  const saveCustomer = async () => {
    try {
      setError('');
      await api.post('/customers', {
        name: form.name.trim(),
        phone: form.phone,
        address: form.address || null,
        gstin: form.gstin || null,
        creditLimitPaise: rupeesToPaise(form.creditLimit),
      });
      setOpenAdd(false);
      setForm({ name: '', phone: '', address: '', gstin: '', creditLimit: '0' });
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save customer');
    }
  };

  return (
    <Box>
      <Paper
        elevation={0}
        sx={{
          p: 2,
          borderRadius: 3,
          border: 1, borderColor: 'divider',
          mb: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <TextField
          size="small"
          placeholder="Search customer by name or 10-digit phone..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            load(e.target.value);
          }}
          sx={{ width: 360 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
        />
        <Button variant="contained" startIcon={<Add />} onClick={() => setOpenAdd(true)}>
          Add Customer
        </Button>
      </Paper>

      <Paper elevation={0} sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell><b>Name</b></TableCell>
                <TableCell><b>Phone</b></TableCell>
                <TableCell><b>GSTIN</b></TableCell>
                <TableCell align="right"><b>Credit Limit</b></TableCell>
                <TableCell align="right"><b>Current Credit</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell><b>{c.name}</b></TableCell>
                  <TableCell>{c.phone || '-'}</TableCell>
                  <TableCell>{c.gstin || '-'}</TableCell>
                  <TableCell align="right">{formatINR(c.creditLimitPaise)}</TableCell>
                  <TableCell align="right">
                    <Chip
                      size="small"
                      label={formatINR(c.currentCreditPaise)}
                      color={c.currentCreditPaise > 0 ? 'warning' : 'default'}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Customer</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
          <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                required
                label="Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                required
                label="Phone (10 digits)"
                value={form.phone}
                onChange={(e) =>
                  setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })
                }
                error={form.phone.length > 0 && form.phone.length !== 10}
                helperText={
                  form.phone.length > 0 && form.phone.length !== 10 ? 'Must be 10 digits' : ''
                }
                inputProps={{ maxLength: 10, inputMode: 'numeric' }}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                label="GSTIN"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Credit Limit (₹)"
                value={form.creditLimit}
                onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={saveCustomer}
            disabled={!form.name.trim() || form.phone.length !== 10}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

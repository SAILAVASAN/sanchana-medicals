import React, { useEffect, useState } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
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
  Chip,
  Alert,
} from '@mui/material';
import api from '../../services/api';
import { formatDate, formatINR, rupeesToPaise } from '../../utils/format';

export default function PaymentsPage() {
  const [registers, setRegisters] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [openingCash, setOpeningCash] = useState('1000');
  const [closingCash, setClosingCash] = useState('');
  const [expForm, setExpForm] = useState({ categoryId: '', description: '', amount: '', paymentMode: 'CASH' });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [rRes, eRes] = await Promise.all([
      api.get('/reports/cash-register'),
      api.get('/reports/expenses'),
    ]);
    setRegisters(rRes.data.data || []);
    setExpenses(eRes.data.data?.expenses || []);
    setCategories(eRes.data.data?.categories || []);
  };

  useEffect(() => {
    load();
  }, []);

  const openReg = registers.find((r) => r.status === 'OPEN');

  const handleOpenReg = async () => {
    await api.post('/reports/cash-register/open', { openingBalancePaise: rupeesToPaise(openingCash) });
    setMsg('Cash register opened.');
    load();
  };

  const handleCloseReg = async () => {
    await api.post('/reports/cash-register/close', { closingBalancePaise: rupeesToPaise(closingCash) });
    setClosingCash('');
    setMsg('Cash register closed.');
    load();
  };

  const addExpense = async () => {
    await api.post('/reports/expenses', {
      categoryId: Number(expForm.categoryId),
      description: expForm.description,
      amountPaise: rupeesToPaise(expForm.amount),
      paymentMode: expForm.paymentMode,
    });
    setExpForm({ categoryId: '', description: '', amount: '', paymentMode: 'CASH' });
    setMsg('Expense recorded.');
    load();
  };

  return (
    <Box>
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid item xs={12} md={5}>
          <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
              Daily Cash Register
            </Typography>
            {openReg ? (
              <Box>
                <Chip label="REGISTER OPEN" color="success" size="small" sx={{ mb: 1.5 }} />
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Opened at {formatDate(openReg.openedAt)} • Opening: <b>{formatINR(openReg.openingBalancePaise)}</b>
                </Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <TextField size="small" type="number" label="Actual Closing Cash (₹)" value={closingCash} onChange={(e) => setClosingCash(e.target.value)} />
                  <Button variant="contained" color="warning" onClick={handleCloseReg} disabled={!closingCash}>
                    Close Register
                  </Button>
                </Box>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField size="small" type="number" label="Opening Balance (₹)" value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} />
                <Button variant="contained" onClick={handleOpenReg}>Open Register</Button>
              </Box>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={7}>
          <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
              Record Shop Expense
            </Typography>
            <Grid container spacing={1}>
              <Grid item xs={12} sm={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Category</InputLabel>
                  <Select label="Category" value={expForm.categoryId} onChange={(e) => setExpForm({ ...expForm, categoryId: e.target.value })}>
                    {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField fullWidth size="small" label="Description" value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} />
              </Grid>
              <Grid item xs={6} sm={2}>
                <TextField fullWidth size="small" type="number" label="Amount (₹)" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
              </Grid>
              <Grid item xs={6} sm={3}>
                <Button fullWidth variant="contained" onClick={addExpense} disabled={!expForm.categoryId || !expForm.description || !expForm.amount}>
                  Add Expense
                </Button>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
      </Grid>

      <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell><b>Date</b></TableCell>
                <TableCell><b>Category</b></TableCell>
                <TableCell><b>Description</b></TableCell>
                <TableCell><b>Mode</b></TableCell>
                <TableCell align="right"><b>Amount</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {expenses.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>{formatDate(e.expenseDate)}</TableCell>
                  <TableCell>{e.category.name}</TableCell>
                  <TableCell>{e.description}</TableCell>
                  <TableCell><Chip label={e.paymentMode} size="small" /></TableCell>
                  <TableCell align="right"><b>{formatINR(e.amountPaise)}</b></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}

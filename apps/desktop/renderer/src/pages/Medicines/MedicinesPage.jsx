import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import { Add, Search } from '@mui/icons-material';
import api from '../../services/api';

const CATEGORY_DEFAULTS = {
  Tablet: { unit: 'Strip', packSize: '10 tablets' },
  Capsule: { unit: 'Strip', packSize: '10 capsules' },
  Syrup: { unit: 'Bottle', packSize: '100 ml' },
  Injection: { unit: 'Vial', packSize: '1 vial / 2 ml' },
  Ointment: { unit: 'Tube', packSize: '20 gm' },
  Drops: { unit: 'Bottle', packSize: '10 ml' },
  Inhaler: { unit: 'Inhaler', packSize: '1 unit' },
  Surgical: { unit: 'Piece', packSize: '1 pc' },
};

export default function MedicinesPage() {
  const [searchParams] = useSearchParams();
  const [medicines, setMedicines] = useState([]);
  const [meta, setMeta] = useState({ categories: [], manufacturers: [], taxRates: [] });
  const [q, setQ] = useState(() => searchParams.get('q') || '');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    genericName: '',
    barcode: '',
    categoryId: '',
    manufacturerId: '',
    hsnCode: '3004',
    gstRateBps: 1200,
    unit: 'Strip',
    packSize: '10 tablets',
    minimumStock: 20,
    rackNumber: '',
    scheduleType: 'OTC',
    prescriptionRequired: false,
  });

  const load = async (query = q) => {
    const [medRes, metaRes] = await Promise.all([
      api.get(`/medicines?q=${encodeURIComponent(query)}`),
      api.get('/medicines/meta'),
    ]);
    setMedicines(medRes.data.data || []);
    setMeta(metaRes.data.data || { categories: [], manufacturers: [], taxRates: [] });
  };

  useEffect(() => {
    const initialQ = searchParams.get('q') || '';
    setQ(initialQ);
    load(initialQ);
  }, [searchParams]);

  const handleSave = async () => {
    await api.post('/medicines', {
      ...form,
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      manufacturerId: form.manufacturerId ? Number(form.manufacturerId) : null,
      gstRateBps: Number(form.gstRateBps),
      minimumStock: Number(form.minimumStock),
      barcode: form.barcode || null,
    });
    setOpen(false);
    setForm({
      name: '',
      genericName: '',
      barcode: '',
      categoryId: '',
      manufacturerId: '',
      hsnCode: '3004',
      gstRateBps: 1200,
      unit: 'Strip',
      packSize: '10 tablets',
      minimumStock: 20,
      rackNumber: '',
      scheduleType: 'OTC',
      prescriptionRequired: false,
    });
    load();
  };

  return (
    <Box>
      <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: 1, borderColor: 'divider', mb: 2, display: 'flex', justifyContent: 'space-between', gap: 2 }}>
        <TextField
          size="small"
          placeholder="Search medicine name, generic name, barcode..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            load(e.target.value);
          }}
          sx={{ width: 380 }}
          InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'action.active' }} /> }}
        />
        <Button variant="contained" startIcon={<Add />} onClick={() => setOpen(true)}>
          Add Medicine
        </Button>
      </Paper>

      <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell><b>Medicine Name</b></TableCell>
                <TableCell><b>Generic</b></TableCell>
                <TableCell><b>Category</b></TableCell>
                <TableCell><b>HSN / GST</b></TableCell>
                <TableCell><b>Rack</b></TableCell>
                <TableCell><b>Schedule</b></TableCell>
                <TableCell align="right"><b>Sellable Stock</b></TableCell>
                <TableCell align="right"><b>Min Stock</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {medicines.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{m.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{m.barcode || 'No barcode'} • {m.packSize}</Typography>
                  </TableCell>
                  <TableCell>{m.genericName || '-'}</TableCell>
                  <TableCell>{m.category?.name || '-'}</TableCell>
                  <TableCell>{m.hsnCode} / {(m.gstRateBps / 100).toFixed(0)}%</TableCell>
                  <TableCell>{m.rackNumber || '-'}</TableCell>
                  <TableCell><Chip label={m.scheduleType} size="small" /></TableCell>
                  <TableCell align="right">
                    <Chip
                      label={`${m.sellableStock} ${m.unit}`}
                      size="small"
                      color={m.isLowStock ? 'error' : 'success'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell align="right">{m.minimumStock}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Medicine Master</DialogTitle>
        <DialogContent>
          <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Medicine Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Generic Name" value={form.genericName} onChange={(e) => setForm({ ...form, genericName: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Barcode" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Rack Number" value={form.rackNumber} onChange={(e) => setForm({ ...form, rackNumber: e.target.value })} />
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Category</InputLabel>
                <Select
                  label="Category"
                  value={form.categoryId}
                  onChange={(e) => {
                    const catId = e.target.value;
                    const cat = meta.categories.find((c) => c.id === catId);
                    const defaults = cat ? CATEGORY_DEFAULTS[cat.name] : null;
                    setForm({
                      ...form,
                      categoryId: catId,
                      ...(defaults || {}),
                    });
                  }}
                >
                  {meta.categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Manufacturer</InputLabel>
                <Select label="Manufacturer" value={form.manufacturerId} onChange={(e) => setForm({ ...form, manufacturerId: e.target.value })}>
                  {meta.manufacturers.map((m) => <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={4}>
              <TextField fullWidth size="small" label="HSN Code" value={form.hsnCode} onChange={(e) => setForm({ ...form, hsnCode: e.target.value })} />
            </Grid>
            <Grid item xs={4}>
              <FormControl fullWidth size="small">
                <InputLabel>GST Rate</InputLabel>
                <Select label="GST Rate" value={form.gstRateBps} onChange={(e) => setForm({ ...form, gstRateBps: e.target.value })}>
                  <MenuItem value={0}>0%</MenuItem>
                  <MenuItem value={500}>5%</MenuItem>
                  <MenuItem value={1200}>12%</MenuItem>
                  <MenuItem value={1800}>18%</MenuItem>
                  <MenuItem value={2800}>28%</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={4}>
              <TextField fullWidth size="small" type="number" label="Min Stock" value={form.minimumStock} onChange={(e) => setForm({ ...form, minimumStock: e.target.value })} />
            </Grid>
            <Grid item xs={4}>
              <TextField fullWidth size="small" label="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </Grid>
            <Grid item xs={4}>
              <TextField fullWidth size="small" label="Pack Size" value={form.packSize} onChange={(e) => setForm({ ...form, packSize: e.target.value })} />
            </Grid>
            <Grid item xs={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Schedule</InputLabel>
                <Select label="Schedule" value={form.scheduleType} onChange={(e) => setForm({ ...form, scheduleType: e.target.value })}>
                  {['OTC', 'H', 'H1', 'X'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={<Checkbox checked={form.prescriptionRequired} onChange={(e) => setForm({ ...form, prescriptionRequired: e.target.checked })} />}
                label="Prescription Required"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={!form.name}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

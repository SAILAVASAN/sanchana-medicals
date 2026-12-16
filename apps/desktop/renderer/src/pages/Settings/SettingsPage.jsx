import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  TextField,
  Button,
  Alert,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Chip,
} from '@mui/material';
import api from '../../services/api';

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/settings').then((res) => setSettings(res.data.data?.settings || null));
    api.get('/auth/users').then((res) => setUsers(res.data.data || [])).catch(() => {});
  }, []);

  const handleSave = async () => {
    await api.put('/settings', {
      shopName: settings.shopName,
      address: settings.address,
      phone: settings.phone,
      gstin: settings.gstin,
      drugLicenseNo: settings.drugLicenseNo,
      pharmacistName: settings.pharmacistName,
      pharmacistRegNo: settings.pharmacistRegNo,
      invoicePrefix: settings.invoicePrefix,
    });
    setMsg('Shop settings updated!');
  };

  if (!settings) return null;

  return (
    <Box>
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 2.5, border: 1, borderColor: 'divider', mb: 2.5 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>
          Shop &amp; Pharmacy Compliance Details
        </Typography>
        <Grid container spacing={1.5}>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth size="small" label="Shop Name" value={settings.shopName} onChange={(e) => setSettings({ ...settings, shopName: e.target.value })} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth size="small" label="Phone" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} />
          </Grid>
          <Grid item xs={12}>
            <TextField fullWidth size="small" label="Address" value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" label="GSTIN" value={settings.gstin} onChange={(e) => setSettings({ ...settings, gstin: e.target.value })} />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" label="Drug License No" value={settings.drugLicenseNo} onChange={(e) => setSettings({ ...settings, drugLicenseNo: e.target.value })} />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" label="Invoice Prefix" value={settings.invoicePrefix} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth size="small" label="Pharmacist Name" value={settings.pharmacistName} onChange={(e) => setSettings({ ...settings, pharmacistName: e.target.value })} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth size="small" label="Pharmacist Reg No" value={settings.pharmacistRegNo} onChange={(e) => setSettings({ ...settings, pharmacistRegNo: e.target.value })} />
          </Grid>
        </Grid>
        <Button variant="contained" sx={{ mt: 2 }} onClick={handleSave}>
          Save Settings
        </Button>
      </Paper>

      {users.length > 0 && (
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            Staff &amp; Role Access
          </Typography>
          <Divider sx={{ mb: 1.5 }} />
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell><b>Username</b></TableCell>
                <TableCell><b>Full Name</b></TableCell>
                <TableCell><b>Role</b></TableCell>
                <TableCell><b>Status</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>{u.username}</TableCell>
                  <TableCell>{u.fullName}</TableCell>
                  <TableCell><Chip label={u.role} size="small" color="primary" variant="outlined" /></TableCell>
                  <TableCell><Chip label={u.isActive ? 'Active' : 'Disabled'} size="small" color={u.isActive ? 'success' : 'default'} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
    </Box>
  );
}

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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
} from '@mui/material';
import { Add, Edit } from '@mui/icons-material';
import api from '../../services/api';

const ROLE_LABELS = {
  ADMIN: 'Admin',
  MANAGER: 'Shop Admin',
  CASHIER: 'Cashier',
};

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [userModal, setUserModal] = useState(null); // null | { mode: 'create' | 'edit', ... }

  const loadUsers = () => {
    api.get('/auth/users').then((res) => setUsers(res.data.data || [])).catch(() => {});
  };

  useEffect(() => {
    api.get('/settings').then((res) => setSettings(res.data.data?.settings || null));
    loadUsers();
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

  const openCreateUser = () => {
    setErr('');
    setUserModal({
      mode: 'create',
      username: '',
      fullName: '',
      email: '',
      phone: '',
      password: '',
      roleName: 'MANAGER',
      isActive: true,
    });
  };

  const openEditUser = (u) => {
    setErr('');
    setUserModal({
      mode: 'edit',
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      email: u.email || '',
      phone: u.phone || '',
      password: '',
      roleName: u.role,
      isActive: u.isActive,
    });
  };

  const saveUser = async () => {
    try {
      setErr('');
      if (userModal.mode === 'create') {
        await api.post('/auth/users', {
          username: userModal.username,
          fullName: userModal.fullName,
          email: userModal.email || null,
          phone: userModal.phone || null,
          password: userModal.password,
          roleName: userModal.roleName,
        });
        setMsg('Staff account created!');
      } else {
        await api.put(`/auth/users/${userModal.id}`, {
          fullName: userModal.fullName,
          email: userModal.email || null,
          phone: userModal.phone || null,
          ...(userModal.password ? { password: userModal.password } : {}),
          roleName: userModal.roleName,
          isActive: userModal.isActive,
        });
        setMsg('Staff account updated!');
      }
      setUserModal(null);
      loadUsers();
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to save user');
    }
  };

  if (!settings) return null;

  return (
    <Box>
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'divider', mb: 2.5 }}>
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
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>
                Staff &amp; Role Access
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Staff can sign in with Username, Email, or 10-digit Phone Number
              </Typography>
            </Box>
            <Button variant="contained" size="small" startIcon={<Add />} onClick={openCreateUser}>
              Add Login
            </Button>
          </Box>
          <Divider sx={{ mb: 1.5 }} />
          <Table size="small">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell>Username</TableCell>
                <TableCell>Full Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell><b>{u.username}</b></TableCell>
                  <TableCell>{u.fullName}</TableCell>
                  <TableCell>{u.email || '-'}</TableCell>
                  <TableCell>{u.phone || '-'}</TableCell>
                  <TableCell>
                    <Chip label={ROLE_LABELS[u.role] || u.role} size="small" color="primary" variant="outlined" />
                  </TableCell>
                  <TableCell>
                    <Chip label={u.isActive ? 'Active' : 'Disabled'} size="small" color={u.isActive ? 'success' : 'default'} />
                  </TableCell>
                  <TableCell align="right">
                    <Button size="small" variant="outlined" startIcon={<Edit />} onClick={() => openEditUser(u)}>
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      <Dialog open={Boolean(userModal)} onClose={() => setUserModal(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{userModal?.mode === 'create' ? 'Add Staff Login' : `Edit Login — ${userModal?.username}`}</DialogTitle>
        <DialogContent>
          {err && <Alert severity="error" sx={{ mt: 1 }}>{err}</Alert>}
          <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
            {userModal?.mode === 'create' && (
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  required
                  label="Username"
                  value={userModal.username}
                  onChange={(e) => setUserModal({ ...userModal, username: e.target.value })}
                />
              </Grid>
            )}
            <Grid item xs={12} sm={userModal?.mode === 'create' ? 6 : 12}>
              <TextField
                fullWidth
                size="small"
                required
                label="Full Name"
                value={userModal?.fullName || ''}
                onChange={(e) => setUserModal({ ...userModal, fullName: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Email (for login)"
                type="email"
                value={userModal?.email || ''}
                onChange={(e) => setUserModal({ ...userModal, email: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Phone (10 digits, for login)"
                value={userModal?.phone || ''}
                onChange={(e) =>
                  setUserModal({ ...userModal, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })
                }
                inputProps={{ maxLength: 10, inputMode: 'numeric' }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Role</InputLabel>
                <Select
                  label="Role"
                  value={userModal?.roleName || 'MANAGER'}
                  onChange={(e) => setUserModal({ ...userModal, roleName: e.target.value })}
                >
                  <MenuItem value="ADMIN">Admin (Full Access)</MenuItem>
                  <MenuItem value="MANAGER">Shop Admin (Store Operations)</MenuItem>
                  <MenuItem value="CASHIER">Cashier (POS Billing)</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                type="password"
                label={userModal?.mode === 'create' ? 'Password *' : 'New Password (optional)'}
                value={userModal?.password || ''}
                onChange={(e) => setUserModal({ ...userModal, password: e.target.value })}
              />
            </Grid>
            {userModal?.mode === 'edit' && (
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(userModal.isActive)}
                      onChange={(e) => setUserModal({ ...userModal, isActive: e.target.checked })}
                    />
                  }
                  label="Account Active"
                />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUserModal(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveUser}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
} from '@mui/material';
import api from '../../services/api';
import { formatDate, formatINR } from '../../utils/format';

export default function InventoryPage() {
  const [tab, setTab] = useState(0);
  const [batches, setBatches] = useState([]);
  const [alerts, setAlerts] = useState({ expired: [], nearExpiry: [], lowStock: [] });
  const [ledger, setLedger] = useState([]);
  const [adjustOpen, setAdjustOpen] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ adjustmentType: 'EXPIRED_BLOCK', quantity: 1, reason: '' });

  const load = async () => {
    const [sRes, aRes, lRes] = await Promise.all([
      api.get('/inventory/stock'),
      api.get('/inventory/alerts'),
      api.get('/inventory/ledger'),
    ]);
    setBatches(sRes.data.data || []);
    setAlerts(aRes.data.data || { expired: [], nearExpiry: [], lowStock: [] });
    setLedger(lRes.data.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdjust = async () => {
    await api.post('/inventory/adjustments', {
      batchId: adjustOpen.id,
      adjustmentType: adjustForm.adjustmentType,
      quantity: Number(adjustForm.quantity),
      reason: adjustForm.reason,
    });
    setAdjustOpen(null);
    load();
  };

  return (
    <Box>
      <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label={`All Batches (${batches.length})`} />
          <Tab label={`Expired / Near Expiry (${alerts.expired.length + alerts.nearExpiry.length})`} />
          <Tab label={`Low Stock (${alerts.lowStock.length})`} />
          <Tab label="Stock Ledger" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell><b>Medicine</b></TableCell>
                  <TableCell><b>Batch No</b></TableCell>
                  <TableCell><b>Expiry</b></TableCell>
                  <TableCell align="right"><b>Cost</b></TableCell>
                  <TableCell align="right"><b>MRP</b></TableCell>
                  <TableCell align="right"><b>Sell Rate</b></TableCell>
                  <TableCell align="right"><b>Available</b></TableCell>
                  <TableCell align="right"><b>Blocked</b></TableCell>
                  <TableCell><b>Action</b></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {batches.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell><b>{b.medicine.name}</b></TableCell>
                    <TableCell>{b.batchNo}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={formatDate(b.expiryDate)}
                        color={b.isExpired ? 'error' : b.daysToExpiry <= 90 ? 'warning' : 'default'}
                      />
                    </TableCell>
                    <TableCell align="right">{formatINR(b.effectiveCostPaise)}</TableCell>
                    <TableCell align="right">{formatINR(b.mrpPaise)}</TableCell>
                    <TableCell align="right">{formatINR(b.sellingRatePaise)}</TableCell>
                    <TableCell align="right">
                      <b>{b.stockQty}</b>
                      {b.looseUnits > 0 && (
                        <Typography variant="caption" color="warning.main" display="block">
                          +{b.looseUnits} loose tabs
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">{b.blockedQty}</TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setAdjustOpen(b);
                          setAdjustForm({
                            adjustmentType: b.isExpired ? 'EXPIRED_BLOCK' : 'DAMAGED',
                            quantity: Math.min(1, b.stockQty),
                            reason: b.isExpired ? 'Expired stock blocked' : '',
                          });
                        }}
                      >
                        Adjust
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 1 && (
        <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell><b>Medicine</b></TableCell>
                  <TableCell><b>Batch</b></TableCell>
                  <TableCell><b>Expiry Date</b></TableCell>
                  <TableCell><b>Status</b></TableCell>
                  <TableCell align="right"><b>Qty</b></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {[...alerts.expired, ...alerts.nearExpiry].map((b) => (
                  <TableRow key={b.id}>
                    <TableCell><b>{b.medicine.name}</b></TableCell>
                    <TableCell>{b.batchNo}</TableCell>
                    <TableCell>{formatDate(b.expiryDate)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={b.daysToExpiry <= 0 ? 'EXPIRED' : `${b.daysToExpiry} days left`}
                        color={b.daysToExpiry <= 30 ? 'error' : 'warning'}
                      />
                    </TableCell>
                    <TableCell align="right">{b.stockQty}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 2 && (
        <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell><b>Medicine</b></TableCell>
                  <TableCell><b>Rack</b></TableCell>
                  <TableCell align="right"><b>Available</b></TableCell>
                  <TableCell align="right"><b>Minimum Stock</b></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {alerts.lowStock.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell><b>{m.name}</b></TableCell>
                    <TableCell>{m.rackNumber || '-'}</TableCell>
                    <TableCell align="right"><Chip label={m.availableStock} size="small" color="error" /></TableCell>
                    <TableCell align="right">{m.minimumStock}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 3 && (
        <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell><b>Date</b></TableCell>
                  <TableCell><b>Medicine</b></TableCell>
                  <TableCell><b>Batch</b></TableCell>
                  <TableCell><b>Type</b></TableCell>
                  <TableCell align="right"><b>In</b></TableCell>
                  <TableCell align="right"><b>Out</b></TableCell>
                  <TableCell align="right"><b>Balance</b></TableCell>
                  <TableCell><b>Notes</b></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {ledger.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{formatDate(l.transactionDate)}</TableCell>
                    <TableCell>{l.medicine.name}</TableCell>
                    <TableCell>{l.batch.batchNo}</TableCell>
                    <TableCell><Chip label={l.transactionType} size="small" /></TableCell>
                    <TableCell align="right">{l.quantityIn || '-'}</TableCell>
                    <TableCell align="right">{l.quantityOut || '-'}</TableCell>
                    <TableCell align="right"><b>{l.balanceQty}</b></TableCell>
                    <TableCell><Typography variant="caption">{l.notes}</Typography></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Dialog open={Boolean(adjustOpen)} onClose={() => setAdjustOpen(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Stock Adjustment — {adjustOpen?.medicine?.name} ({adjustOpen?.batchNo})</DialogTitle>
        <DialogContent>
          <FormControl fullWidth size="small" sx={{ mt: 1, mb: 1.5 }}>
            <InputLabel>Adjustment Type</InputLabel>
            <Select
              label="Adjustment Type"
              value={adjustForm.adjustmentType}
              onChange={(e) => setAdjustForm({ ...adjustForm, adjustmentType: e.target.value })}
            >
              <MenuItem value="EXPIRED_BLOCK">Block Expired Stock</MenuItem>
              <MenuItem value="DAMAGED">Mark Damaged</MenuItem>
              <MenuItem value="INCREASE">Increase Stock</MenuItem>
              <MenuItem value="DECREASE">Decrease Stock</MenuItem>
            </Select>
          </FormControl>
          <TextField
            fullWidth
            size="small"
            type="number"
            label="Quantity"
            value={adjustForm.quantity}
            onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
            sx={{ mb: 1.5 }}
          />
          <TextField
            fullWidth
            size="small"
            label="Reason *"
            value={adjustForm.reason}
            onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAdjustOpen(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleAdjust} disabled={!adjustForm.reason}>Apply</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

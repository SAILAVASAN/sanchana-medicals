import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import api from '../../services/api';
import { formatINR } from '../../utils/format';

export default function GstReportsPage() {
  const [from, setFrom] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState([]);

  const load = async () => {
    const res = await api.get(`/reports/gst?from=${from}&to=${to}`);
    setRows(res.data.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Box>
      <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: 1, borderColor: 'divider', mb: 2, display: 'flex', gap: 1.5, alignItems: 'center' }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mr: 'auto' }}>
          HSN-Wise GST Summary (GSTR-1 Ready)
        </Typography>
        <TextField size="small" type="date" label="From" InputLabelProps={{ shrink: true }} value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField size="small" type="date" label="To" InputLabelProps={{ shrink: true }} value={to} onChange={(e) => setTo(e.target.value)} />
        <Button variant="contained" onClick={load}>Generate</Button>
      </Paper>

      <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell><b>HSN Code</b></TableCell>
                <TableCell align="right"><b>GST Rate</b></TableCell>
                <TableCell align="right"><b>Qty</b></TableCell>
                <TableCell align="right"><b>Taxable Value</b></TableCell>
                <TableCell align="right"><b>CGST</b></TableCell>
                <TableCell align="right"><b>SGST</b></TableCell>
                <TableCell align="right"><b>IGST</b></TableCell>
                <TableCell align="right"><b>Total Tax</b></TableCell>
                <TableCell align="right"><b>Total Value</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No GST sales records for selected period.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r, idx) => (
                  <TableRow key={idx}>
                    <TableCell><b>{r.hsnCode}</b></TableCell>
                    <TableCell align="right">{(r.gstRateBps / 100).toFixed(0)}%</TableCell>
                    <TableCell align="right">{r.quantity}</TableCell>
                    <TableCell align="right">{formatINR(r.taxablePaise)}</TableCell>
                    <TableCell align="right">{formatINR(r.cgstPaise)}</TableCell>
                    <TableCell align="right">{formatINR(r.sgstPaise)}</TableCell>
                    <TableCell align="right">{formatINR(r.igstPaise)}</TableCell>
                    <TableCell align="right"><b>{formatINR(r.totalTaxPaise)}</b></TableCell>
                    <TableCell align="right"><b>{formatINR(r.totalAmountPaise)}</b></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}

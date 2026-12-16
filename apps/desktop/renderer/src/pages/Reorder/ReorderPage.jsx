import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  LinearProgress,
} from '@mui/material';
import { ShoppingCartCheckout, CheckCircle } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';

export default function ReorderPage() {
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/inventory/alerts')
      .then((res) => setLowStock(res.data.data?.lowStock || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LinearProgress />;

  return (
    <Box>
      <Paper
        elevation={0}
        sx={{
          p: 2.2,
          borderRadius: 3,
          border: 1, borderColor: 'divider',
          mb: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1.5,
        }}
      >
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>
            Low Stock &amp; Reorder List ({lowStock.length})
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Medicines whose sellable stock has fallen below their configured Minimum Stock level
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<ShoppingCartCheckout />}
          onClick={() => navigate('/purchases')}
        >
          Go to Purchases
        </Button>
      </Paper>

      <Paper elevation={0} sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Medicine</TableCell>
                <TableCell>Rack</TableCell>
                <TableCell align="right">Available Stock</TableCell>
                <TableCell align="right">Min Stock</TableCell>
                <TableCell align="right">Suggested Order Qty</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {lowStock.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                    <CheckCircle color="success" sx={{ mb: 0.5 }} />
                    <Typography variant="body2" color="text.secondary">
                      All medicines are above their minimum stock threshold!
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                lowStock.map((m) => {
                  const shortfall = Math.max(1, m.minimumStock - m.availableStock);
                  return (
                    <TableRow key={m.id}>
                      <TableCell><b>{m.name}</b></TableCell>
                      <TableCell>{m.rackNumber || '-'}</TableCell>
                      <TableCell align="right">
                        <Chip
                          size="small"
                          label={m.availableStock}
                          color={m.availableStock === 0 ? 'error' : 'warning'}
                        />
                      </TableCell>
                      <TableCell align="right">{m.minimumStock}</TableCell>
                      <TableCell align="right">
                        <Chip size="small" label={`+${shortfall} units`} color="primary" variant="outlined" />
                      </TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" onClick={() => navigate('/purchases')}>
                          Reorder
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}

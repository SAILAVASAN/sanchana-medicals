import React, { useState } from 'react';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Alert,
  InputAdornment,
  Chip,
} from '@mui/material';
import { Lock, Person } from '@mui/icons-material';
import { useAuthStore } from '../../store/useAuthStore';
import BrandLogo from '../../components/BrandLogo';

export default function LoginPage() {
  const { login, loading, error } = useAuthStore();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');

  const handleSubmit = async (e) => {
    e.preventDefault();
    await login(username, password);
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #e8f5ef 0%, #fdf8ec 55%, #f4f7f6 100%)',
        p: 2,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 430,
          p: 4,
          borderRadius: 3.5,
          border: '1px solid #d9e8e0',
          boxShadow: '0 14px 36px rgba(15, 107, 75, 0.09)',
        }}
      >
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Box sx={{ mb: 1.2 }}>
            <BrandLogo size={64} />
          </Box>
          <Typography variant="h5" fontWeight={800} color="#0f3d2e">
            Sanchana Medicals
          </Typography>
          <Typography variant="subtitle1" fontWeight={700} color="#b78628" sx={{ mb: 0.5 }}>
            &amp; Lakshmi Clinic
          </Typography>
          <Chip
            label="Veppur, Vellore – 635803"
            size="small"
            sx={{ bgcolor: '#e8f5ef', color: '#0f6b4b', fontWeight: 600 }}
          />
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit}>
          <TextField
            fullWidth
            label="Username, Email or Phone"
            placeholder="admin / email / 10-digit phone"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            margin="normal"
            required
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Person fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            fullWidth
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            margin="normal"
            required
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Lock fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
          />
          <Button
            type="submit"
            fullWidth
            variant="contained"
            size="large"
            disabled={loading}
            sx={{ mt: 2.5, py: 1.3, borderRadius: 2, fontWeight: 700 }}
          >
            {loading ? 'Signing in...' : 'Sign In to POS'}
          </Button>
        </form>

        <Box sx={{ mt: 2.5, p: 1.5, bgcolor: '#f5f8f7', borderRadius: 2, textAlign: 'center' }}>
          <Typography variant="caption" color="text.secondary" display="block">
            Demo: <b>admin / admin123</b> • <b>manager / manager123</b> • <b>cashier / cashier123</b>
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}

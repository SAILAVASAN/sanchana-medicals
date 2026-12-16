import React, { Suspense, lazy, useMemo } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline, LinearProgress } from '@mui/material';
import { useAuthStore } from './store/useAuthStore';
import { useThemeStore } from './store/useThemeStore';
import MainLayout from './layouts/MainLayout';

const LoginPage = lazy(() => import('./pages/Login/LoginPage'));
const DashboardPage = lazy(() => import('./pages/Dashboard/DashboardPage'));
const BillingPage = lazy(() => import('./pages/Billing/BillingPage'));
const MedicinesPage = lazy(() => import('./pages/Medicines/MedicinesPage'));
const InventoryPage = lazy(() => import('./pages/Inventory/InventoryPage'));
const ReorderPage = lazy(() => import('./pages/Reorder/ReorderPage'));
const PurchasesPage = lazy(() => import('./pages/Purchases/PurchasesPage'));
const ReturnsPage = lazy(() => import('./pages/Returns/ReturnsPage'));
const SuppliersPage = lazy(() => import('./pages/Suppliers/SuppliersPage'));
const CustomersPage = lazy(() => import('./pages/Customers/CustomersPage'));
const PaymentsPage = lazy(() => import('./pages/Payments/PaymentsPage'));
const ReportsPage = lazy(() => import('./pages/Reports/ReportsPage'));
const GstReportsPage = lazy(() => import('./pages/Reports/GstReportsPage'));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage'));

function getAppTheme(mode) {
  const isDark = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      primary: { main: '#16a34a', light: '#dcfce7', dark: '#15803d', contrastText: '#ffffff' },
      secondary: { main: '#b78628' },
      background: {
        default: isDark ? '#0f172a' : '#f6f9f7',
        paper: isDark ? '#1e293b' : '#ffffff',
      },
      text: {
        primary: isDark ? '#f8fafc' : '#111827',
        secondary: isDark ? '#94a3b8' : '#6b7280',
      },
    },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: '"Plus Jakarta Sans", "Inter", "Segoe UI", Roboto, sans-serif',
      h5: { fontWeight: 800, letterSpacing: '-0.02em' },
      h6: { fontWeight: 700, letterSpacing: '-0.015em' },
      subtitle1: { fontWeight: 700, letterSpacing: '-0.01em' },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600, borderRadius: 10, boxShadow: 'none' },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            boxShadow: '0 1px 2px rgba(16, 24, 40, 0.04)',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 600, borderRadius: 8 },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          head: {
            fontSize: 12,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: isDark ? '#94a3b8' : '#6b7280',
          },
        },
      },
    },
  });
}

function ProtectedRoute({ children }) {
  const token = useAuthStore((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return (
    <MainLayout>
      <Suspense fallback={<LinearProgress />}>{children}</Suspense>
    </MainLayout>
  );
}

export default function App() {
  const token = useAuthStore((s) => s.token);
  const mode = useThemeStore((s) => s.mode);
  const theme = useMemo(() => getAppTheme(mode), [mode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <HashRouter>
        <Suspense fallback={<LinearProgress />}>
          <Routes>
            <Route path="/login" element={token ? <Navigate to="/" replace /> : <LoginPage />} />
            <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/billing" element={<ProtectedRoute><BillingPage /></ProtectedRoute>} />
            <Route path="/medicines" element={<ProtectedRoute><MedicinesPage /></ProtectedRoute>} />
            <Route path="/inventory" element={<ProtectedRoute><InventoryPage /></ProtectedRoute>} />
            <Route path="/reorder" element={<ProtectedRoute><ReorderPage /></ProtectedRoute>} />
            <Route path="/purchases" element={<ProtectedRoute><PurchasesPage /></ProtectedRoute>} />
            <Route path="/returns" element={<ProtectedRoute><ReturnsPage /></ProtectedRoute>} />
            <Route path="/suppliers" element={<ProtectedRoute><SuppliersPage /></ProtectedRoute>} />
            <Route path="/customers" element={<ProtectedRoute><CustomersPage /></ProtectedRoute>} />
            <Route path="/payments" element={<ProtectedRoute><PaymentsPage /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
            <Route path="/gst-reports" element={<ProtectedRoute><GstReportsPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
    </ThemeProvider>
  );
}

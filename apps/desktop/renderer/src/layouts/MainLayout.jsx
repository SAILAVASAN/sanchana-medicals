import React, { useEffect, useState } from 'react';
import {
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Avatar,
  Chip,
  Divider,
  TextField,
  InputAdornment,
  Button,
  Tooltip,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  PointOfSale as PosIcon,
  Medication as MedicineIcon,
  Inventory2 as InventoryIcon,
  ShoppingCart as PurchaseIcon,
  AssignmentReturn as ReturnIcon,
  LocalShipping as SupplierIcon,
  People as CustomerIcon,
  AccountBalanceWallet as PaymentsIcon,
  Assessment as ReportsIcon,
  ReceiptLong as GstIcon,
  Settings as SettingsIcon,
  Logout as LogoutIcon,
  Search as SearchIcon,
  Menu as MenuIcon,
  AddShoppingCart as QuickBillIcon,
  DarkMode as DarkModeIcon,
  LightMode as LightModeIcon,
  InstallDesktop as InstallAppIcon,
  ShoppingBag as ReorderIcon,
  ChevronLeft as CollapseIcon,
  ChevronRight as ExpandIcon,
} from '@mui/icons-material';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import BrandLogo from '../components/BrandLogo';

const DRAWER_WIDTH = 248;
const COLLAPSED_WIDTH = 72;

const NAV_GROUPS = [
  {
    title: 'OVERVIEW',
    items: [
      { label: 'Dashboard', path: '/', icon: <DashboardIcon fontSize="small" /> },
      { label: 'POS Billing', path: '/billing', icon: <PosIcon fontSize="small" /> },
    ],
  },
  {
    title: 'INVENTORY & STOCK',
    items: [
      { label: 'Medicine Master', path: '/medicines', icon: <MedicineIcon fontSize="small" /> },
      { label: 'Inventory', path: '/inventory', icon: <InventoryIcon fontSize="small" /> },
      { label: 'Reorder', path: '/reorder', icon: <ReorderIcon fontSize="small" /> },
      { label: 'Purchases', path: '/purchases', icon: <PurchaseIcon fontSize="small" /> },
      { label: 'Returns', path: '/returns', icon: <ReturnIcon fontSize="small" /> },
    ],
  },
  {
    title: 'PARTIES & ACCOUNTS',
    items: [
      { label: 'Suppliers', path: '/suppliers', icon: <SupplierIcon fontSize="small" /> },
      { label: 'Customers', path: '/customers', icon: <CustomerIcon fontSize="small" /> },
      { label: 'Cash & Expenses', path: '/payments', icon: <PaymentsIcon fontSize="small" /> },
    ],
  },
  {
    title: 'ANALYTICS & SYSTEM',
    items: [
      { label: 'Reports', path: '/reports', icon: <ReportsIcon fontSize="small" /> },
      { label: 'GST Reports', path: '/gst-reports', icon: <GstIcon fontSize="small" /> },
      { label: 'Settings', path: '/settings', icon: <SettingsIcon fontSize="small" /> },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function MainLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { mode, toggleMode } = useThemeStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);

  const currentWidth = collapsed ? COLLAPSED_WIDTH : DRAWER_WIDTH;

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
    } else {
      alert('In Chrome / Edge, click the Install icon in the address bar (or Menu → Install Sanchana POS) to install as a Desktop App.');
    }
  };

  const currentTitle =
    ALL_ITEMS.find((n) => n.path === location.pathname)?.label || 'Sanchana Medicals';

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    if (!quickSearch.trim()) return;
    navigate(`/medicines?q=${encodeURIComponent(quickSearch.trim())}`);
    setQuickSearch('');
  };

  const drawerContent = (isCollapsed = false) => (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: mode === 'dark' ? '#0f1f17' : '#f2fbf5',
        overflowX: 'hidden',
        '& ::-webkit-scrollbar': { width: 5 },
        '& ::-webkit-scrollbar-thumb': {
          backgroundColor: mode === 'dark' ? 'rgba(74, 222, 128, 0.25)' : 'rgba(22, 163, 74, 0.22)',
          borderRadius: 4,
        },
      }}
    >
      <Box
        sx={{
          px: isCollapsed ? 1 : 2,
          py: 1.8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, minWidth: 0 }}>
          <BrandLogo size={isCollapsed ? 34 : 38} />
          {!isCollapsed && (
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" fontWeight={800} lineHeight={1.15} color="text.primary" noWrap>
                Sanchana Medicals
              </Typography>
              <Typography variant="caption" color="#d4a23a" fontWeight={700} noWrap display="block">
                &amp; Lakshmi Clinic
              </Typography>
            </Box>
          )}
        </Box>
        {!isCollapsed && (
          <Tooltip title="Collapse side menu">
            <IconButton size="small" onClick={() => setCollapsed(true)} sx={{ display: { xs: 'none', md: 'inline-flex' } }}>
              <CollapseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {isCollapsed && (
        <Box sx={{ display: 'flex', justifyContent: 'center', pb: 1 }}>
          <Tooltip title="Expand side menu" placement="right">
            <IconButton size="small" onClick={() => setCollapsed(false)}>
              <ExpandIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}

      <Divider />

      <Box sx={{ px: isCollapsed ? 1 : 1.5, py: 1.2, flex: 1, overflowY: 'auto' }}>
        {NAV_GROUPS.map((group) => (
          <Box key={group.title} sx={{ mb: isCollapsed ? 0.8 : 1.6 }}>
            {!isCollapsed && (
              <Typography
                variant="caption"
                sx={{
                  px: 1.2,
                  mb: 0.6,
                  display: 'block',
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  color: '#9ca3af',
                }}
              >
                {group.title}
              </Typography>
            )}
            <List disablePadding>
              {group.items.map((item) => {
                const active = location.pathname === item.path;
                const btn = (
                  <ListItemButton
                    key={item.path}
                    onClick={() => {
                      navigate(item.path);
                      setMobileOpen(false);
                    }}
                    sx={{
                      borderRadius: 2.2,
                      mb: 0.35,
                      py: 0.75,
                      px: isCollapsed ? 1 : 1.2,
                      justifyContent: isCollapsed ? 'center' : 'flex-start',
                      bgcolor: active ? (mode === 'dark' ? 'rgba(22, 163, 74, 0.24)' : '#dcfce7') : 'transparent',
                      border: active ? '1px solid #22c55e' : '1px solid transparent',
                      color: active ? (mode === 'dark' ? '#4ade80' : '#14532d') : 'text.secondary',
                      '&:hover': {
                        bgcolor: active
                          ? mode === 'dark'
                            ? 'rgba(22, 163, 74, 0.28)'
                            : '#dcfce7'
                          : mode === 'dark'
                          ? 'rgba(255,255,255,0.05)'
                          : '#e6f7ec',
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: isCollapsed ? 0 : 32,
                        justifyContent: 'center',
                        color: active ? (mode === 'dark' ? '#4ade80' : '#16a34a') : 'text.secondary',
                      }}
                    >
                      {item.icon}
                    </ListItemIcon>
                    {!isCollapsed && (
                      <ListItemText
                        primary={item.label}
                        primaryTypographyProps={{
                          fontSize: 13,
                          fontWeight: active ? 700 : 500,
                        }}
                      />
                    )}
                  </ListItemButton>
                );
                return isCollapsed ? (
                  <Tooltip key={item.path} title={item.label} placement="right">
                    {btn}
                  </Tooltip>
                ) : (
                  btn
                );
              })}
            </List>
          </Box>
        ))}
      </Box>

      <Divider />

      <Box sx={{ p: isCollapsed ? 1 : 1.5 }}>
        {isCollapsed ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
            <Tooltip title={mode === 'dark' ? 'Light Mode' : 'Dark Mode'} placement="right">
              <IconButton size="small" onClick={toggleMode}>
                {mode === 'dark' ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Logout" placement="right">
              <IconButton size="small" color="error" onClick={logout}>
                <LogoutIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        ) : (
          <>
            <Box sx={{ display: 'flex', gap: 1, mb: 1.2 }}>
              <Button
                fullWidth
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={mode === 'dark' ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
                onClick={toggleMode}
                sx={{ borderColor: '#e5e7eb', fontSize: 12, py: 0.55 }}
              >
                {mode === 'dark' ? 'Light' : 'Dark'}
              </Button>
              {!window?.electronAPI && (
                <Button
                  fullWidth
                  size="small"
                  variant="outlined"
                  color="primary"
                  startIcon={<InstallAppIcon fontSize="small" />}
                  onClick={handleInstallApp}
                  sx={{ fontSize: 12, py: 0.55 }}
                >
                  Install
                </Button>
              )}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, mb: 1.2, px: 0.5 }}>
              <Avatar sx={{ width: 32, height: 32, bgcolor: '#15803d', fontSize: 13, fontWeight: 700 }}>
                {user?.role === 'ADMIN' ? 'A' : (user?.fullName || 'U')[0]}
              </Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" fontWeight={700} noWrap color="text.primary">
                  {user?.role === 'ADMIN' ? 'Admin' : user?.fullName}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap display="block">
                  {user?.role === 'ADMIN'
                    ? 'Super Admin'
                    : user?.role === 'MANAGER'
                    ? 'Store Admin'
                    : 'Cashier'}
                </Typography>
              </Box>
            </Box>
            <Button
              fullWidth
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<LogoutIcon fontSize="small" />}
              onClick={logout}
              sx={{
                borderColor: 'divider',
                color: 'text.secondary',
                fontSize: 12.5,
                py: 0.6,
                '&:hover': { bgcolor: 'rgba(220, 38, 38, 0.1)', borderColor: '#dc2626', color: '#dc2626' },
              }}
            >
              Logout
            </Button>
          </>
        )}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default', color: 'text.primary' }}>
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
      >
        {drawerContent(false)}
      </Drawer>

      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          width: currentWidth,
          flexShrink: 0,
          transition: 'width 0.2s ease',
          '& .MuiDrawer-paper': {
            width: currentWidth,
            boxSizing: 'border-box',
            borderRight: 1,
            borderColor: 'divider',
            transition: 'width 0.2s ease',
          },
        }}
      >
        {drawerContent(collapsed)}
      </Drawer>

      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflowX: 'hidden' }}>
        <AppBar
          position="sticky"
          elevation={0}
          sx={{
            bgcolor: 'background.paper',
            color: 'text.primary',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Toolbar sx={{ justifyContent: 'space-between', gap: 2, minHeight: '62px !important' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconButton sx={{ display: { md: 'none' } }} onClick={() => setMobileOpen(true)}>
                <MenuIcon />
              </IconButton>
              <IconButton sx={{ display: { xs: 'none', md: 'inline-flex' } }} onClick={() => setCollapsed((c) => !c)}>
                <MenuIcon />
              </IconButton>
              <Box>
                <Typography variant="h6" fontWeight={800} color="text.primary" lineHeight={1.2} noWrap>
                  {currentTitle}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
                  Sanchana Medicals &amp; Lakshmi Clinic • Vellore – 635803
                </Typography>
              </Box>
            </Box>

            <Box
              component="form"
              onSubmit={handleGlobalSearch}
              sx={{ display: { xs: 'none', sm: 'block' }, flex: 1, maxWidth: 340 }}
            >
              <TextField
                fullWidth
                size="small"
                placeholder="Search medicine or generic..."
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    bgcolor: 'action.hover',
                    borderRadius: 2.5,
                    fontSize: 13,
                  },
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                }}
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
              {location.pathname !== '/billing' && (
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<QuickBillIcon />}
                  onClick={() => navigate('/billing')}
                  sx={{ px: 2, py: 0.75 }}
                >
                  New Bill
                </Button>
              )}
              <Chip
                label={user?.role || 'STAFF'}
                size="small"
                sx={{ bgcolor: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', fontWeight: 700 }}
              />
            </Box>
          </Toolbar>
        </AppBar>

        <Box component="main" sx={{ p: { xs: 1.5, sm: 2.5 }, flex: 1 }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}

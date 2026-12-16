import React, { useEffect, useState } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Chip,
  List,
  ListItem,
  ListItemText,
  LinearProgress,
  Button,
  useTheme,
} from '@mui/material';
import {
  ShoppingCart,
  LocalMall,
  TrendingUp,
  WarningAmber,
  Receipt,
  ArrowForward,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { formatINR, formatDate } from '../../utils/format';

function RingGauge({ percent, label }) {
  const size = 96;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (Math.min(100, Math.max(0, percent)) / 100) * circ;

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#22c55e"
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="caption" fontWeight={800} color="#15803d">
          {label}
        </Typography>
      </Box>
    </Box>
  );
}

function SalesAreaChart({ series }) {
  const pointsData =
    series && series.length > 1
      ? series
      : [
          { date: 'Day 1', totalPaise: 0 },
          { date: 'Today', totalPaise: series?.[0]?.totalPaise || 0 },
        ];

  const width = 460;
  const height = 120;
  const pad = 14;
  const maxVal = Math.max(100, ...pointsData.map((d) => d.totalPaise));

  const coords = pointsData.map((d, idx) => {
    const x = pad + (idx / Math.max(1, pointsData.length - 1)) * (width - pad * 2);
    const y = height - pad - (d.totalPaise / maxVal) * (height - pad * 2);
    return { x, y, ...d };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height - pad} L ${coords[0].x} ${height - pad} Z`;

  return (
    <Box sx={{ width: '100%', overflow: 'hidden' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 130, display: 'block' }}>
        <defs>
          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22c55e" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#salesGrad)" />
        <path d={linePath} fill="none" stroke="#16a34a" strokeWidth="2.4" strokeLinecap="round" />
        {coords.map((c, idx) => (
          <circle key={idx} cx={c.x} cy={c.y} r="3.5" fill="#16a34a" stroke="#ffffff" strokeWidth="1.5" />
        ))}
      </svg>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {pointsData[0]?.date}
        </Typography>
        <Typography variant="caption" fontWeight={700} color="#15803d">
          {pointsData[pointsData.length - 1]?.date}
        </Typography>
      </Box>
    </Box>
  );
}

function MetricCard({ title, value, subtitle, icon, accentColor = '#16a34a', sparkColor = '#22c55e' }) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.2,
        borderRadius: 3,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: 1.8,
              bgcolor: `${accentColor}20`,
              color: accentColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </Box>
          <Typography variant="body2" color="text.secondary" fontWeight={600}>
            {title}
          </Typography>
        </Box>
      </Box>

      <Typography
        variant="h5"
        fontWeight={800}
        color="text.primary"
        sx={{ fontVariantNumeric: 'tabular-nums', mb: 0.5 }}
      >
        {value}
      </Typography>

      <Typography variant="caption" color="text.secondary" sx={{ mb: 1.2, display: 'block' }}>
        {subtitle}
      </Typography>

      <svg viewBox="0 0 180 26" style={{ width: '100%', height: 24 }}>
        <path
          d="M 2 20 L 35 14 L 70 17 L 105 9 L 140 13 L 178 4"
          fill="none"
          stroke={sparkColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </Paper>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  useEffect(() => {
    api
      .get('/reports/dashboard')
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LinearProgress />;
  if (!data) return <Typography>Failed to load dashboard.</Typography>;

  const totalStockItems = Math.max(1, data.stockSummary.totalMedicines);
  const inStockPct = Math.round((data.stockSummary.inStockCount / totalStockItems) * 100);

  const totalCollections = Math.max(
    1,
    (data.paymentBreakdown.CASH || 0) +
      (data.paymentBreakdown.UPI || 0) +
      (data.paymentBreakdown.CARD || 0) +
      (data.paymentBreakdown.CREDIT || 0)
  );

  const paymentModes = [
    { key: 'CASH', label: 'Cash', color: '#16a34a' },
    { key: 'UPI', label: 'UPI', color: '#0ea5e9' },
    { key: 'CARD', label: 'Card', color: '#8b5cf6' },
    { key: 'CREDIT', label: 'Credit', color: '#f59e0b' },
  ];

  return (
    <Box>
      {/* Hero At-a-Glance Card (ControlX style) */}
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 2.5,
          borderRadius: 3.5,
          border: 1,
          borderColor: isDark ? 'rgba(34, 197, 94, 0.35)' : '#dcfce7',
          background: isDark
            ? 'linear-gradient(120deg, rgba(22, 163, 74, 0.14) 0%, #1e293b 55%, #1e293b 100%)'
            : 'linear-gradient(120deg, #f0fdf4 0%, #ffffff 48%, #ffffff 100%)',
        }}
      >
        <Grid container spacing={3} alignItems="center">
          <Grid item xs={12} md={6}>
            <Typography
              variant="caption"
              sx={{ fontWeight: 700, letterSpacing: '0.08em', color: 'text.secondary', display: 'block', mb: 1.5 }}
            >
              STORE AT A GLANCE
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, mb: 2 }}>
              <RingGauge percent={inStockPct} label="Stock OK" />
              <Box>
                <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {inStockPct}%
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  medicines in healthy stock
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Chip label={`In Stock: ${data.stockSummary.inStockCount}`} size="small" sx={{ bgcolor: '#dcfce7', color: '#15803d' }} />
                  <Chip label={`Low: ${data.stockSummary.lowStockCount}`} size="small" sx={{ bgcolor: '#fef3c7', color: '#b45309' }} />
                  <Chip label={`Expiry Alerts: ${data.expiryAlertCount}`} size="small" sx={{ bgcolor: '#fee2e2', color: '#b91c1c' }} />
                </Box>
              </Box>
            </Box>
            <Typography variant="body2" color="text.secondary">
              Today&apos;s counter billed <b>{data.todayInvoiceCount} invoices</b> totaling{' '}
              <b>{formatINR(data.todaySalesTotalPaise)}</b> with an estimated batch gross profit of{' '}
              <b>{formatINR(data.todayGrossProfitPaise)}</b>.
            </Typography>
          </Grid>

          <Grid item xs={12} md={6}>
            <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  Sales Trend (This Month)
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Daily invoice totals
                </Typography>
              </Box>
              <SalesAreaChart series={data.salesSeries} />
            </Paper>
          </Grid>
        </Grid>
      </Paper>

      {/* 4 KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            title="Today's Sales"
            value={formatINR(data.todaySalesTotalPaise)}
            subtitle={`${data.todayInvoiceCount} invoices generated`}
            icon={<ShoppingCart fontSize="small" />}
            accentColor="#16a34a"
            sparkColor="#22c55e"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            title="Gross Profit"
            value={formatINR(data.todayGrossProfitPaise)}
            subtitle="Calculated from batch cost"
            icon={<TrendingUp fontSize="small" />}
            accentColor="#7c3aed"
            sparkColor="#8b5cf6"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            title="Today's Purchases"
            value={formatINR(data.todayPurchaseTotalPaise)}
            subtitle={`Supplier Payable: ${formatINR(data.totalSupplierOutstandingPaise)}`}
            icon={<LocalMall fontSize="small" />}
            accentColor="#0284c7"
            sparkColor="#38bdf8"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            title="Low Stock / Expiry"
            value={`${data.lowStockCount} / ${data.expiryAlertCount}`}
            subtitle="Items needing attention"
            icon={<WarningAmber fontSize="small" />}
            accentColor="#dc2626"
            sparkColor="#ef4444"
          />
        </Grid>
      </Grid>

      {/* Payment Breakdown Bar + Top Selling */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid item xs={12} md={7}>
          <Paper elevation={0} sx={{ p: 2.4, borderRadius: 3, border: 1, borderColor: 'divider', height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>
                  Today&apos;s Payment Collections
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Breakdown by Cash, UPI, Card &amp; Customer Credit
                </Typography>
              </Box>
              <Button size="small" variant="contained" endIcon={<ArrowForward />} onClick={() => navigate('/billing')}>
                Open POS
              </Button>
            </Box>

            {/* Segmented horizontal bar */}
            <Box sx={{ display: 'flex', height: 14, borderRadius: 2, overflow: 'hidden', bgcolor: '#f3f4f6', mb: 2 }}>
              {paymentModes.map((m) => {
                const amt = data.paymentBreakdown[m.key] || 0;
                const pct = (amt / totalCollections) * 100;
                if (pct <= 0) return null;
                return <Box key={m.key} sx={{ width: `${pct}%`, bgcolor: m.color }} />;
              })}
            </Box>

            <Grid container spacing={1.5}>
              {paymentModes.map((m) => (
                <Grid item xs={6} sm={3} key={m.key}>
                  <Box sx={{ p: 1.4, borderRadius: 2, bgcolor: 'action.hover', border: 1, borderColor: 'divider' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, mb: 0.4 }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: m.color }} />
                      <Typography variant="caption" fontWeight={700} color="text.secondary">
                        {m.label}
                      </Typography>
                    </Box>
                    <Typography variant="body1" fontWeight={800} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatINR(data.paymentBreakdown[m.key] || 0)}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Paper>
        </Grid>

        <Grid item xs={12} md={5}>
          <Paper elevation={0} sx={{ p: 2.4, borderRadius: 3, border: 1, borderColor: 'divider', height: '100%' }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
              Top Selling Medicines (Month)
            </Typography>
            {data.topSellingMedicines.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No sales recorded this month yet.
              </Typography>
            ) : (
              <List dense disablePadding>
                {data.topSellingMedicines.map((m) => (
                  <ListItem key={m.medicineId} disableGutters sx={{ py: 0.7, borderBottom: '1px solid #f3f4f6' }}>
                    <ListItemText
                      primary={m.name}
                      secondary={`${m.qtySold} units sold`}
                      primaryTypographyProps={{ fontWeight: 600, fontSize: 13.5 }}
                    />
                    <Typography variant="body2" fontWeight={800} color="#15803d" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatINR(m.salesPaise)}
                    </Typography>
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Bottom Row: Expiry Alerts & Recent Transactions */}
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper elevation={0} sx={{ p: 2.4, borderRadius: 3, border: 1, borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Expiry Alerts (90 Days &amp; Expired)
              </Typography>
              <Button size="small" onClick={() => navigate('/inventory')}>View All</Button>
            </Box>
            {data.expiryAlerts.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No expiry alerts.</Typography>
            ) : (
              <List dense disablePadding>
                {data.expiryAlerts.map((b) => (
                  <ListItem key={b.id} disableGutters sx={{ py: 0.7, borderBottom: '1px solid #f3f4f6' }}>
                    <ListItemText
                      primary={`${b.medicineName} (Batch: ${b.batchNo})`}
                      secondary={`Qty: ${b.stockQty} • Exp: ${formatDate(b.expiryDate)}`}
                      primaryTypographyProps={{ fontWeight: 600, fontSize: 13.5 }}
                    />
                    <Chip
                      size="small"
                      label={b.daysLeft <= 0 ? 'EXPIRED' : `${b.daysLeft}d left`}
                      sx={{
                        bgcolor: b.daysLeft <= 30 ? '#fee2e2' : '#fef3c7',
                        color: b.daysLeft <= 30 ? '#b91c1c' : '#b45309',
                        fontWeight: 700,
                      }}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper elevation={0} sx={{ p: 2.4, borderRadius: 3, border: 1, borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Recent Transactions
              </Typography>
              <Receipt fontSize="small" color="action" />
            </Box>
            {data.recentTransactions.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No recent transactions.</Typography>
            ) : (
              <List dense disablePadding>
                {data.recentTransactions.map((t) => (
                  <ListItem key={t.id} disableGutters sx={{ py: 0.7, borderBottom: '1px solid #f3f4f6' }}>
                    <ListItemText
                      primary={`${t.docNo} • ${t.party}`}
                      secondary={formatDate(t.date)}
                      primaryTypographyProps={{ fontWeight: 600, fontSize: 13.5 }}
                    />
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="body2" fontWeight={800} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatINR(t.amountPaise)}
                      </Typography>
                      <Chip
                        label={t.type}
                        size="small"
                        sx={{
                          height: 20,
                          fontSize: 11,
                          bgcolor: t.type === 'Sale' ? '#dcfce7' : '#e0f2fe',
                          color: t.type === 'Sale' ? '#15803d' : '#0369a1',
                        }}
                      />
                    </Box>
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

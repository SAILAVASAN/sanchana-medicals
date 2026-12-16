import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Grid,
  Paper,
  TextField,
  Button,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Tooltip,
  Autocomplete,
  Checkbox,
  FormControlLabel,
  ToggleButtonGroup,
  ToggleButton,
} from '@mui/material';
import {
  Delete,
  QrCodeScanner,
  Print,
  Receipt,
  CheckCircle,
  PersonAdd,
  WhatsApp,
  Sms,
  Image as ImageIcon,
} from '@mui/icons-material';
import api from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore, parsePackUnits } from '../../store/useCartStore';
import { formatINR, formatExpiry, rupeesToPaise } from '../../utils/format';

export default function BillingPage() {
  const user = useAuthStore((s) => s.user);
  const {
    items,
    customerId,
    patientName,
    patientAgeGender,
    doctorName,
    showCustomerOnInvoice,
    supplyType,
    priceMode,
    addItem,
    updateQty,
    updateDiscountPct,
    removeItem,
    setField,
    clearCart,
  } = useCartStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [sellMode, setSellMode] = useState('PACK'); // 'PACK' | 'LOOSE'
  const [allMedicines, setAllMedicines] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [cashTendered, setCashTendered] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedSale, setCompletedSale] = useState(null);
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [newCust, setNewCust] = useState({ name: '', phone: '' });
  const [autoWhatsapp, setAutoWhatsapp] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const barcodeRef = useRef(null);

  useEffect(() => {
    api.get('/customers').then((res) => setCustomers(res.data.data || []));
    api.get('/medicines').then((res) => {
      const list = res.data.data || [];
      setAllMedicines(list);
      setSearchResults(list);
    });
  }, []);

  // Keyboard shortcuts: F2 focus search, F9 complete bill
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        barcodeRef.current?.focus();
      } else if (e.key === 'F9' && items.length > 0 && !submitting) {
        e.preventDefault();
        handleCheckout();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSearch = (val) => {
    setSearchQuery(val);
    const q = val.trim().toLowerCase();
    if (!q) {
      setSearchResults(allMedicines);
      return;
    }
    setSearchResults(
      allMedicines.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.genericName || '').toLowerCase().includes(q) ||
          (m.barcode || '').toLowerCase().includes(q)
      )
    );
  };

  const handleBarcodeSubmit = async (e) => {
    e.preventDefault();
    const code = searchQuery.trim();
    if (!code) return;
    setError('');
    try {
      const res = await api.get(`/medicines/barcode/${encodeURIComponent(code)}`);
      const med = res.data.data;
      if (!med.fefoBatch) {
        setError(`No non-expired stock available for ${med.name}`);
        return;
      }
      addItem(med, med.fefoBatch, sellMode === 'LOOSE');
      setSearchQuery('');
    } catch {
      if (searchResults.length > 0 && searchResults[0].fefoBatch) {
        addItem(searchResults[0], searchResults[0].fefoBatch, sellMode === 'LOOSE');
        setSearchQuery('');
      } else {
        setError(`No sellable medicine found for "${code}"`);
      }
    }
  };

  const totals = items.reduce(
    (acc, item) => {
      const gross = item.quantity * item.unitPricePaise;
      const disc = Math.min(item.discountPaise || 0, gross);
      let taxable;
      let tax;
      let lineTotal;
      if (priceMode === 'INCLUSIVE') {
        const net = gross - disc;
        taxable = Math.round((net * 10000) / (10000 + item.gstRateBps));
        tax = net - taxable;
        lineTotal = net;
      } else {
        taxable = gross - disc;
        tax = Math.round((taxable * item.gstRateBps) / 10000);
        lineTotal = taxable + tax;
      }
      acc.gross += gross;
      acc.taxable += taxable;
      acc.tax += tax;
      acc.discount += disc;
      acc.rawTotal += lineTotal;
      return acc;
    },
    { gross: 0, taxable: 0, tax: 0, discount: 0, rawTotal: 0 }
  );
  const roundedTotal = Math.round(totals.rawTotal / 100) * 100;
  const roundOff = roundedTotal - totals.rawTotal;
  const cashTenderedPaise = rupeesToPaise(cashTendered);
  const changeReturnPaise = Math.max(0, cashTenderedPaise - roundedTotal);

  const handleCheckout = async () => {
    if (items.length === 0) return;
    if (!customerId && !patientName.trim()) {
      setError('Please select a Customer or enter Patient Name before completing the bill');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        customerId: customerId || null,
        patientName: patientName || null,
        patientAgeGender: patientAgeGender || null,
        doctorName: doctorName || null,
        showCustomerOnInvoice,
        supplyType,
        priceMode,
        idempotencyKey,
        items: items.map((i) => ({
          medicineId: i.medicineId,
          batchId: i.batchId,
          quantity: i.quantity,
          isLoose: Boolean(i.isLoose),
          discountPaise: i.discountPaise || 0,
        })),
        payments: [
          {
            method: paymentMethod,
            amountPaise: roundedTotal,
            reference: paymentRef || null,
          },
        ],
      };
      const res = await api.post('/sales', payload);
      const createdSale = res.data.data;
      setCompletedSale(createdSale);
      if (autoWhatsapp && createdSale?.customer?.phone && /^[0-9]{10}$/.test(createdSale.customer.phone)) {
        window.open(buildWhatsAppUrl(createdSale), '_blank');
      }
      clearCart();
      setPaymentRef('');
      setCashTendered('');
      setIdempotencyKey(crypto.randomUUID());
      const medRes = await api.get('/medicines');
      const list = medRes.data.data || [];
      setAllMedicines(list);
      setSearchResults(list);
    } catch (err) {
      setError(err.response?.data?.message || 'Billing failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAddCustomer = async () => {
    if (!newCust.name.trim() || !/^[0-9]{10}$/.test(newCust.phone)) {
      setError('Customer name and a valid 10-digit phone number are required');
      return;
    }
    try {
      const res = await api.post('/customers', {
        name: newCust.name.trim(),
        phone: newCust.phone,
      });
      const created = res.data.data;
      setCustomers((prev) => [...prev, created]);
      setField('customerId', created.id);
      setQuickCustOpen(false);
      setNewCust({ name: '', phone: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add customer');
    }
  };

  const openPrintPdf = async (saleId, format) => {
    const res = await api.get(`/sales/${saleId}/print?format=${format}`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    window.open(url, '_blank');
  };

  const buildBillMessage = (sale) => {
    if (!sale) return '';
    const itemLines = (sale.items || [])
      .map(
        (i, idx) =>
          `${idx + 1}. ${i.medicine?.name || 'Item'} (B:${i.batch?.batchNo || '-'}) x${i.quantity} = ${formatINR(i.lineTotalPaise)}`
      )
      .join('\n');
    const discLine = sale.discountPaise > 0 ? `\nDiscount (-): -${formatINR(sale.discountPaise)}` : '';
    return (
      `🏥 *Sanchana Medicals & Lakshmi Clinic*\n` +
      `1/18B, Gudiyatham Road, Veppur, Vellore - 635803\n\n` +
      `🧾 Bill No: *${sale.invoiceNo}*\n` +
      `👤 Customer: ${sale.customer?.name || sale.patientName || 'Customer'}\n` +
      `--------------------------\n` +
      `${itemLines}\n` +
      `--------------------------` +
      `${discLine}\n` +
      `*Total Payable: ${formatINR(sale.totalPaise)}*\n` +
      `✅ Status: ${sale.paymentStatus}\n\n` +
      `Thank you! Get well soon.`
    );
  };

  const copyBillImageWithLogo = async (sale) => {
    if (!sale) return;
    const canvas = document.createElement('canvas');
    const itemsList = sale.items || [];
    const width = 560;
    const height = 270 + itemsList.length * 26 + (sale.discountPaise > 0 ? 22 : 0);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Card background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Emerald header banner
    ctx.fillStyle = '#f0fdf4';
    ctx.fillRect(0, 0, width, 96);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 94, width, 2);

    // Draw medical cross + gold ring logo
    const cx = 44;
    const cy = 48;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#b78628';
    ctx.stroke();

    ctx.fillStyle = '#0f6b4b';
    ctx.fillRect(cx - 5, cy - 15, 10, 30);
    ctx.fillRect(cx - 15, cy - 5, 30, 10);

    // Shop title & address
    ctx.fillStyle = '#0f3d2e';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Sanchana Medicals & Lakshmi Clinic', 82, 42);
    ctx.fillStyle = '#4b5563';
    ctx.font = '12.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('1/18B, Gudiyatham Road, Veppur, Vellore - 635803', 82, 64);

    // Invoice & Customer meta
    let y = 122;
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Bill No: ${sale.invoiceNo}`, 24, y);
    ctx.font = '13px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Customer: ${sale.customer?.name || sale.patientName || 'Customer'}`, 24, y + 22);

    y += 44;
    ctx.strokeStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();

    y += 22;
    ctx.font = '13px "Segoe UI", Arial, sans-serif';
    for (let idx = 0; idx < itemsList.length; idx++) {
      const it = itemsList[idx];
      ctx.fillStyle = '#111827';
      ctx.fillText(`${idx + 1}. ${it.medicine?.name || 'Item'} (B:${it.batch?.batchNo || '-'}) x${it.quantity}`, 24, y);
      ctx.textAlign = 'right';
      ctx.fillText(formatINR(it.lineTotalPaise), width - 24, y);
      ctx.textAlign = 'left';
      y += 24;
    }

    ctx.strokeStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();
    y += 22;

    if (sale.discountPaise > 0) {
      ctx.fillStyle = '#15803d';
      ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Discount (-)', 24, y);
      ctx.textAlign = 'right';
      ctx.fillText(`- ${formatINR(sale.discountPaise)}`, width - 24, y);
      ctx.textAlign = 'left';
      y += 22;
    }

    ctx.fillStyle = '#0f6b4b';
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Total Payable', 24, y + 4);
    ctx.textAlign = 'right';
    ctx.fillText(formatINR(sale.totalPaise), width - 24, y + 4);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#6b7280';
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Status: ${sale.paymentStatus}   •   Thank you! Get well soon.`, 24, y + 32);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        alert('Bill image with logo copied! Press Ctrl+V in WhatsApp to send.');
      } catch {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${sale.invoiceNo}.png`;
        a.click();
      }
    }, 'image/png');
  };

  const buildWhatsAppUrl = (sale) => {
    const phone = (sale?.customer?.phone || '').replace(/\D/g, '');
    const text = encodeURIComponent(buildBillMessage(sale));
    return phone.length === 10
      ? `https://wa.me/91${phone}?text=${text}`
      : `https://wa.me/?text=${text}`;
  };

  const buildSmsUrl = (sale) => {
    const phone = (sale?.customer?.phone || '').replace(/\D/g, '');
    const body = encodeURIComponent(buildBillMessage(sale).replace(/\*/g, ''));
    return phone.length === 10 ? `sms:+91${phone}?body=${body}` : `sms:?body=${body}`;
  };

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {/* Top Patient / Rx / Staff Header Strip */}
      <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: 1, borderColor: 'divider', mb: 2 }}>
        <Grid container spacing={1.5} alignItems="center">
          <Grid item xs={12} sm={3}>
            <TextField
              fullWidth
              size="small"
              label="Patient Name"
              placeholder="Patient name"
              value={patientName}
              onChange={(e) => setField('patientName', e.target.value)}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              fullWidth
              size="small"
              label="Doctor / Rx"
              placeholder="Dr. Gomathy or Rx no"
              value={doctorName}
              onChange={(e) => setField('doctorName', e.target.value)}
            />
          </Grid>
          <Grid item xs={6} sm={2}>
            <TextField
              fullWidth
              size="small"
              label="Age / Gender"
              placeholder="e.g. 45Y / M"
              value={patientAgeGender}
              onChange={(e) => setField('patientAgeGender', e.target.value)}
            />
          </Grid>
          <Grid item xs={6} sm={2}>
            <TextField
              fullWidth
              size="small"
              label="Staff / Attendant"
              value={user?.fullName || ''}
              InputProps={{ readOnly: true }}
            />
          </Grid>
          <Grid item xs={12} sm={2}>
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={showCustomerOnInvoice}
                  onChange={(e) => setField('showCustomerOnInvoice', e.target.checked)}
                />
              }
              label={<Typography variant="caption" fontWeight={600}>Print patient on bill</Typography>}
            />
          </Grid>
        </Grid>
      </Paper>

      <Grid container spacing={2}>
        {/* Left: Medicine Search & Cart */}
        <Grid item xs={12} lg={8}>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: 1, borderColor: 'divider', mb: 2 }}>
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
              <Box component="form" onSubmit={handleBarcodeSubmit} sx={{ flex: 1, minWidth: 240, display: 'flex', gap: 1 }}>
                <TextField
                  inputRef={barcodeRef}
                  fullWidth
                  size="small"
                  autoFocus
                  placeholder={
                    sellMode === 'LOOSE'
                      ? 'Search tablet/capsule to bill loose (F2)...'
                      : 'Scan barcode or search medicine (F2)...'
                  }
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  InputProps={{
                    startAdornment: <QrCodeScanner color="primary" sx={{ mr: 1 }} />,
                  }}
                />
                <Button type="submit" variant="contained" sx={{ px: 2.5 }}>
                  Add
                </Button>
              </Box>

              <ToggleButtonGroup
                size="small"
                exclusive
                value={sellMode}
                onChange={(_, val) => val && setSellMode(val)}
              >
                <ToggleButton value="PACK" sx={{ px: 1.5, fontSize: 12, fontWeight: 700 }}>
                  Full Pack
                </ToggleButton>
                <ToggleButton
                  value="LOOSE"
                  sx={{
                    px: 1.5,
                    fontSize: 12,
                    fontWeight: 700,
                    '&.Mui-selected': { bgcolor: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b', borderColor: '#f59e0b' },
                  }}
                >
                  Loose Tablet
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>

            {/* Clean compact search results (only shown when searching, or top 6) */}
            {(searchQuery.trim() ? searchResults : searchResults.slice(0, 6)).length > 0 && (
              <Box
                sx={{
                  mt: 1.5,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2,
                  maxHeight: 168,
                  overflowY: 'auto',
                }}
              >
                {(searchQuery.trim() ? searchResults : searchResults.slice(0, 6))
                  .filter((m) => sellMode === 'PACK' || parsePackUnits(m.packSize) > 1)
                  .slice(0, 8)
                  .map((med) => {
                    const units = parsePackUnits(med.packSize);
                    const isLoose = sellMode === 'LOOSE';
                    const price = med.fefoBatch
                      ? isLoose
                        ? Math.round(med.fefoBatch.sellingRatePaise / units)
                        : med.fefoBatch.sellingRatePaise
                      : 0;
                    return (
                      <Box
                        key={`${med.id}-${sellMode}`}
                        onClick={() => {
                          if (!med.fefoBatch) {
                            setError(`No sellable batch for ${med.name}`);
                            return;
                          }
                          addItem(med, med.fefoBatch, isLoose);
                          setSearchQuery('');
                        }}
                        sx={{
                          px: 1.5,
                          py: 0.9,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: med.fefoBatch ? 'pointer' : 'not-allowed',
                          borderBottom: 1,
                          borderColor: 'divider',
                          '&:last-child': { borderBottom: 'none' },
                          '&:hover': { bgcolor: med.fefoBatch ? 'action.hover' : 'transparent' },
                        }}
                      >
                        <Box>
                          <Typography variant="body2" fontWeight={600}>
                            {med.name}{' '}
                            <Typography component="span" variant="caption" color="text.secondary">
                              • {med.packSize}
                            </Typography>
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {med.genericName || med.hsnCode} • Stock: {med.sellableStock} {med.unit}
                          </Typography>
                        </Box>
                        <Typography variant="body2" fontWeight={700} color={med.fefoBatch ? 'primary.main' : 'text.disabled'}>
                          {med.fefoBatch ? `${formatINR(price)}${isLoose ? ' / tab' : ''}` : 'Out of Stock'}
                        </Typography>
                      </Box>
                    );
                  })}
              </Box>
            )}
          </Paper>

          <Paper elevation={0} sx={{ borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell><b>Medicine</b></TableCell>
                    <TableCell><b>Batch / Exp</b></TableCell>
                    <TableCell align="right"><b>Rate</b></TableCell>
                    <TableCell align="center"><b>Qty</b></TableCell>
                    <TableCell align="right"><b>Disc %</b></TableCell>
                    <TableCell align="right"><b>GST</b></TableCell>
                    <TableCell align="right"><b>Total</b></TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                        Cart is empty. Scan a barcode or click a medicine above to start billing.
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((item) => {
                      const gross = item.quantity * item.unitPricePaise;
                      const net = Math.max(0, gross - (item.discountPaise || 0));
                      const tax =
                        priceMode === 'INCLUSIVE'
                          ? net - Math.round((net * 10000) / (10000 + item.gstRateBps))
                          : Math.round((net * item.gstRateBps) / 10000);
                      const lineTotal = priceMode === 'INCLUSIVE' ? net : net + tax;
                      return (
                        <TableRow key={`${item.medicineId}-${item.batchId}-${item.isLoose ? 'L' : 'S'}`}>
                          <TableCell>
                            <Typography variant="body2" fontWeight={600}>
                              {item.name}{' '}
                              {item.isLoose && (
                                <Chip label="Loose Tab" size="small" sx={{ height: 18, fontSize: 10, bgcolor: '#fffbeb', color: '#b45309' }} />
                              )}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">HSN: {item.hsnCode}</Typography>
                          </TableCell>
                          <TableCell>
                            <Chip label={item.batchNo} size="small" sx={{ mr: 0.5 }} />
                            <Typography variant="caption" display="block" color="text.secondary">
                              Exp: {formatExpiry(item.expiryDate)} (Avail: {item.availableQty}{item.isLoose ? ' tabs' : ''})
                            </Typography>
                          </TableCell>
                          <TableCell align="right">{formatINR(item.unitPricePaise)}</TableCell>
                          <TableCell align="center">
                            <TextField
                              type="number"
                              size="small"
                              value={item.quantity}
                              onChange={(e) =>
                                updateQty(item.medicineId, item.batchId, item.isLoose, Number(e.target.value))
                              }
                              inputProps={{ min: 1, max: item.availableQty, style: { width: 52, textAlign: 'center' } }}
                            />
                          </TableCell>
                          <TableCell align="right">
                            <TextField
                              type="number"
                              size="small"
                              value={item.discountPct ?? 0}
                              onChange={(e) =>
                                updateDiscountPct(
                                  item.medicineId,
                                  item.batchId,
                                  item.isLoose,
                                  e.target.value
                                )
                              }
                              inputProps={{ min: 0, max: 100, step: 0.5, style: { width: 54, textAlign: 'right' } }}
                            />
                            {item.discountPaise > 0 && (
                              <Typography variant="caption" color="success.main" display="block">
                                -{formatINR(item.discountPaise)}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right">{(item.gstRateBps / 100).toFixed(0)}%</TableCell>
                          <TableCell align="right"><b>{formatINR(lineTotal)}</b></TableCell>
                          <TableCell>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => removeItem(item.medicineId, item.batchId, item.isLoose)}
                            >
                              <Delete fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        {/* Right: Customer, Tax & Payment Panel */}
        <Grid item xs={12} lg={4}>
          <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
              Invoice &amp; Payment
            </Typography>

            <Box sx={{ display: 'flex', gap: 1, mb: 1.5, alignItems: 'center' }}>
              <Autocomplete
                fullWidth
                size="small"
                options={customers}
                getOptionLabel={(option) => `${option.name} (${option.phone || 'No phone'})`}
                value={customers.find((c) => c.id === customerId) || null}
                onChange={(_, val) => setField('customerId', val ? val.id : null)}
                renderInput={(params) => (
                  <TextField {...params} label="Search Customer (Name / Phone)" placeholder="Type name or 10-digit phone..." />
                )}
              />
              <Tooltip title="Quick Add Customer">
                <IconButton color="primary" onClick={() => setQuickCustOpen(true)} sx={{ border: '1px solid #d4e8de', borderRadius: 2 }}>
                  <PersonAdd fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>

            <Grid container spacing={1} sx={{ mb: 2 }}>
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Supply Type</InputLabel>
                  <Select
                    label="Supply Type"
                    value={supplyType}
                    onChange={(e) => setField('supplyType', e.target.value)}
                  >
                    <MenuItem value="INTRA_STATE">Intra-State (CGST+SGST)</MenuItem>
                    <MenuItem value="INTER_STATE">Inter-State (IGST)</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Tax Mode</InputLabel>
                  <Select
                    label="Tax Mode"
                    value={priceMode}
                    onChange={(e) => setField('priceMode', e.target.value)}
                  >
                    <MenuItem value="EXCLUSIVE">GST Exclusive</MenuItem>
                    <MenuItem value="INCLUSIVE">GST Inclusive</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <Divider sx={{ my: 1.5 }} />

            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" color="text.secondary">Gross Amount</Typography>
              <Typography variant="body2">{formatINR(totals.gross)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" color="success.main" fontWeight={600}>Discount (-)</Typography>
              <Typography variant="body2" color="success.main" fontWeight={600}>- {formatINR(totals.discount)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" color="text.secondary">Taxable Amount</Typography>
              <Typography variant="body2">{formatINR(totals.taxable)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" color="text.secondary">Total GST</Typography>
              <Typography variant="body2">{formatINR(totals.tax)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" color="text.secondary">Round Off</Typography>
              <Typography variant="body2">{formatINR(roundOff)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', my: 1.5, p: 1.5, bgcolor: 'rgba(22, 163, 74, 0.14)', borderRadius: 2 }}>
              <Typography variant="subtitle1" fontWeight={700} color="primary.main">Net Payable</Typography>
              <Typography variant="h6" fontWeight={800} color="primary.main">{formatINR(roundedTotal)}</Typography>
            </Box>

            <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
              <InputLabel>Payment Mode</InputLabel>
              <Select
                label="Payment Mode"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <MenuItem value="CASH">Cash</MenuItem>
                <MenuItem value="UPI">UPI</MenuItem>
                <MenuItem value="CARD">Card</MenuItem>
                <MenuItem value="CREDIT">Customer Credit</MenuItem>
              </Select>
            </FormControl>

            {paymentMethod === 'CASH' ? (
              <Box sx={{ mb: 1.5 }}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Cash Received (₹)"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                />
                {cashTenderedPaise > roundedTotal && (
                  <Typography variant="caption" color="primary" fontWeight={700} sx={{ mt: 0.5, display: 'block' }}>
                    Change to Return: {formatINR(changeReturnPaise)}
                  </Typography>
                )}
              </Box>
            ) : (
              <TextField
                fullWidth
                size="small"
                label="Reference / Transaction ID"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                sx={{ mb: 1.5 }}
              />
            )}

            <Box sx={{ mb: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Auto-open WhatsApp on Bill
              </Typography>
              <Button
                size="small"
                variant={autoWhatsapp ? 'contained' : 'outlined'}
                color="success"
                startIcon={<WhatsApp fontSize="small" />}
                onClick={() => setAutoWhatsapp((v) => !v)}
                sx={{ py: 0.3, px: 1.2, fontSize: 11.5 }}
              >
                {autoWhatsapp ? 'ON' : 'OFF'}
              </Button>
            </Box>

            <Button
              fullWidth
              variant="contained"
              size="large"
              disabled={items.length === 0 || submitting}
              onClick={handleCheckout}
              sx={{ py: 1.4, borderRadius: 2, fontWeight: 700 }}
            >
              {submitting ? 'Processing...' : `Complete Bill (F9) • ${formatINR(roundedTotal)}`}
            </Button>
          </Paper>
        </Grid>
      </Grid>

      {/* Quick Add Customer Modal */}
      <Dialog open={quickCustOpen} onClose={() => setQuickCustOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Quick Add Customer</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            size="small"
            label="Customer / Patient Name *"
            value={newCust.name}
            onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
            sx={{ mt: 1, mb: 1.5 }}
          />
          <TextField
            fullWidth
            size="small"
            required
            label="Phone Number (10 digits)"
            value={newCust.phone}
            onChange={(e) =>
              setNewCust({ ...newCust, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })
            }
            error={newCust.phone.length > 0 && newCust.phone.length !== 10}
            helperText={
              newCust.phone.length > 0 && newCust.phone.length !== 10
                ? 'Enter exactly 10 digits'
                : 'Digits only (10 digits)'
            }
            inputProps={{ maxLength: 10, inputMode: 'numeric' }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQuickCustOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleQuickAddCustomer}
            disabled={!newCust.name.trim() || newCust.phone.length !== 10}
          >
            Save &amp; Select
          </Button>
        </DialogActions>
      </Dialog>

      {/* Invoice Completed Modal */}
      <Dialog open={Boolean(completedSale)} onClose={() => setCompletedSale(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CheckCircle color="success" /> Invoice Generated
        </DialogTitle>
        <DialogContent>
          <Typography variant="body1" fontWeight={700}>
            {completedSale?.invoiceNo}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Total: {formatINR(completedSale?.totalPaise)} • Status: {completedSale?.paymentStatus}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, mb: 1.5 }}>
            <Button
              fullWidth
              variant="contained"
              startIcon={<Receipt />}
              onClick={() => openPrintPdf(completedSale.id, 'THERMAL')}
            >
              80mm Thermal
            </Button>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<Print />}
              onClick={() => openPrintPdf(completedSale.id, 'A4')}
            >
              A4 Medical Bill
            </Button>
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, mb: 1.5 }}>
            <Button
              fullWidth
              variant="contained"
              color="success"
              startIcon={<WhatsApp />}
              onClick={() => window.open(buildWhatsAppUrl(completedSale), '_blank')}
            >
              Send WhatsApp
            </Button>
            <Button
              fullWidth
              variant="outlined"
              color="primary"
              startIcon={<Sms />}
              onClick={() => {
                window.location.href = buildSmsUrl(completedSale);
              }}
            >
              Send SMS
            </Button>
          </Box>
          <Button
            fullWidth
            variant="outlined"
            color="success"
            startIcon={<ImageIcon />}
            onClick={() => copyBillImageWithLogo(completedSale)}
          >
            Copy Bill Image (with Logo) for WhatsApp
          </Button>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCompletedSale(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export function formatINR(paise) {
  const num = Number(paise || 0) / 100;
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function paiseToRupees(paise) {
  return Number(((paise || 0) / 100).toFixed(2));
}

export function rupeesToPaise(rupees) {
  const n = Number(rupees || 0);
  return Number.isNaN(n) ? 0 : Math.round(n * 100);
}

export function formatDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatExpiry(d) {
  if (!d) return '-';
  const dt = new Date(d);
  return `${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
}

/**
 * Integer-paise monetary utilities to avoid JavaScript floating-point drift.
 */

function rupeesToPaise(rupees) {
  if (rupees === null || rupees === undefined || rupees === '') return 0;
  const num = Number(rupees);
  if (Number.isNaN(num)) throw new Error(`Invalid monetary value: ${rupees}`);
  return Math.round(num * 100);
}

function paiseToRupees(paise) {
  return Number(((paise || 0) / 100).toFixed(2));
}

function formatINR(paise) {
  const value = ((paise || 0) / 100).toFixed(2);
  return `₹${value}`;
}

function computeInvoiceRoundOff(paiseTotal) {
  const nearestRupeePaise = Math.round(paiseTotal / 100) * 100;
  const roundOffPaise = nearestRupeePaise - paiseTotal;
  return {
    roundedTotalPaise: nearestRupeePaise,
    roundOffPaise,
  };
}

module.exports = {
  rupeesToPaise,
  paiseToRupees,
  formatINR,
  computeInvoiceRoundOff,
};

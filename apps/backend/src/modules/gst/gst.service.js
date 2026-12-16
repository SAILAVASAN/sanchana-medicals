const { PRICE_MODES, SUPPLY_TYPES } = require('../../../../../shared/constants/pharmacy');

/**
 * Calculate item-level GST using integer paise arithmetic.
 * Discounts are applied before tax calculation.
 */
function calculateLineGst({
  quantity,
  unitPricePaise,
  discountPaise = 0,
  gstRateBps = 0,
  priceMode = PRICE_MODES.EXCLUSIVE,
  supplyType = SUPPLY_TYPES.INTRA_STATE,
}) {
  if (quantity <= 0) {
    throw new Error('Quantity must be greater than zero');
  }
  if (unitPricePaise < 0 || discountPaise < 0) {
    throw new Error('Price and discount cannot be negative');
  }

  const grossPaise = quantity * unitPricePaise;
  const clampedDiscountPaise = Math.min(discountPaise, grossPaise);

  let taxablePaise;
  let taxPaise;
  let lineTotalPaise;

  if (priceMode === PRICE_MODES.INCLUSIVE) {
    const netInclusivePaise = grossPaise - clampedDiscountPaise;
    taxablePaise = Math.round((netInclusivePaise * 10000) / (10000 + gstRateBps));
    taxPaise = netInclusivePaise - taxablePaise;
    lineTotalPaise = netInclusivePaise;
  } else {
    taxablePaise = grossPaise - clampedDiscountPaise;
    taxPaise = Math.round((taxablePaise * gstRateBps) / 10000);
    lineTotalPaise = taxablePaise + taxPaise;
  }

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (supplyType === SUPPLY_TYPES.INTER_STATE) {
    igstPaise = taxPaise;
  } else {
    cgstPaise = Math.floor(taxPaise / 2);
    sgstPaise = taxPaise - cgstPaise;
  }

  return {
    grossPaise,
    discountPaise: clampedDiscountPaise,
    taxablePaise,
    gstRateBps,
    cgstPaise,
    sgstPaise,
    igstPaise,
    taxPaise,
    lineTotalPaise,
  };
}

module.exports = {
  calculateLineGst,
};

import { effectivePrice } from './basket.js';

// Rohlik states pack size as text ("250 g", "cca 1,5 kg", "10 ks", "100 praní").
// Its unitPrice is per kg, litre, piece, metre or wash accordingly, but doesn't
// say which — so we read that from the pack size.
const UNITS = {
  g: ['kg', 0.001],
  kg: ['kg', 1],
  ml: ['l', 0.001],
  l: ['l', 1],
  ks: ['piece', 1],
  m: ['metre', 1],
  'praní': ['wash', 1],
};

export function parsePackSize(textualAmount) {
  const match = String(textualAmount ?? '').trim().match(/^(cca )?(\d+(?:[.,]\d+)?) (\S+)$/);
  const known = match && UNITS[match[3]];
  if (!known) return null;
  const quantity = Number(match[2].replace(',', '.')) * known[1];
  return quantity > 0 ? { unit: known[0], quantity, approximate: Boolean(match[1]) } : null;
}

// What you really save by buying `candidate` instead of your `usual` item, at
// today's prices. Same exact pack size: the difference per pack. Otherwise: the
// difference per unit. Returns null when it isn't cheaper, or when the two can't
// be compared honestly (unreadable size, or grams against pieces).
// `ratio` is candidate price / usual price on whichever basis was used.
export function compareToUsual(usual, candidate) {
  const a = parsePackSize(usual?.textualAmount);
  const b = parsePackSize(candidate?.textualAmount);
  const usualPrice = effectivePrice(usual?.prices);
  const price = effectivePrice(candidate?.prices);
  if (!a || !b || a.unit !== b.unit || !(usualPrice > 0) || !(price > 0)) return null;

  const samePack = !a.approximate && !b.approximate && Math.abs(a.quantity - b.quantity) < 1e-9;
  if (samePack) {
    const amount = Math.round((usualPrice - price) * 100) / 100;
    return amount > 0 ? { saving: { basis: 'pack', amount }, ratio: price / usualPrice } : null;
  }

  const usualPerUnit = usual.prices.unitPrice ?? usualPrice / a.quantity;
  const perUnit = candidate.prices.unitPrice ?? price / b.quantity;
  const ratio = perUnit / usualPerUnit;
  // Rounded down so we never overstate; under 1% isn't worth suggesting.
  const percent = Math.floor((1 - ratio) * 100 + 1e-9);
  return percent >= 1 ? { saving: { basis: 'unit', percent, unit: a.unit }, ratio } : null;
}

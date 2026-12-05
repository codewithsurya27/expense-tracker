/**
 * Pure functions for minor unit money calculations.
 * Always handles money as integers (paise, cents).
 */

/**
 * Converts a major currency unit number (e.g. 10.50) to integer minor units (1050).
 * Uses Number.EPSILON to avoid binary floating point representation issues (e.g. 1.005 * 100 = 100.49999999999999).
 */
export function toMinorUnits(amount: number): number {
  if (isNaN(amount) || !isFinite(amount)) return 0;
  return Math.round((amount + (amount >= 0 ? Number.EPSILON : -Number.EPSILON)) * 100);
}

/**
 * Converts integer minor units (e.g. 1050) to decimal major currency (10.50).
 */
export function fromMinorUnits(minor: number): number {
  if (isNaN(minor) || !isFinite(minor)) return 0;
  return minor / 100;
}

/**
 * Formats minor units using Intl.NumberFormat.
 */
export function formatMoney(
  minor: number,
  currency: string = 'INR',
  locale: string = 'en-IN'
): string {
  const major = fromMinorUnits(minor);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

/**
 * Parses user input string (e.g. "1,234.50" or "45") into integer minor units.
 */
export function parseMoney(input: string): number {
  if (!input || typeof input !== 'string') return 0;
  // Clean whitespace and comma thousands separators
  const cleaned = input.trim().replace(/,/g, '');
  const parsed = parseFloat(cleaned);
  if (isNaN(parsed) || !isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return toMinorUnits(parsed);
}

export function addMoney(a: number, b: number): number {
  return Math.round(a) + Math.round(b);
}

export function subtractMoney(a: number, b: number): number {
  return Math.round(a) - Math.round(b);
}

/**
 * Keeps only digits and a single decimal point, with at most 2 decimals.
 * Rejects minus signs, letters and anything else as the user types.
 */
export function sanitizeAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;
  const intPart = cleaned.slice(0, firstDot);
  const decPart = cleaned.slice(firstDot + 1).replace(/\./g, '').slice(0, 2);
  return `${intPart}.${decPart}`;
}

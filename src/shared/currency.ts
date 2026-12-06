export interface NormalizedPrice {
  price: number;
  currency: string;
  wasPence: boolean;
  originalCurrency: string;
}

/**
 * London Stock Exchange (XLON) quotes many equities in pence (GBX / GBp).
 * Normalize to GBP (price / 100) before market-cap, ratio, or FX calculations.
 */
export function normalizeLondonPence(price: number, currency: string): NormalizedPrice {
  const trimmed = currency.trim();
  if (trimmed === 'GBX' || trimmed === 'GBp') {
    return {
      price: Number((price / 100).toFixed(6)),
      currency: 'GBP',
      wasPence: true,
      originalCurrency: trimmed,
    };
  }
  return {
    price,
    currency: trimmed.toUpperCase(),
    wasPence: false,
    originalCurrency: trimmed,
  };
}

/**
 * Convert an amount from any developed-market currency (including GBX/GBp)
 * to a target base currency using USD-based ECB rates (1 USD = rates[CCY] CCY).
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  targetCurrency: string,
  usdRates: Record<string, number>,
): number {
  const normalized = normalizeLondonPence(amount, fromCurrency);
  const src = normalized.currency;
  const dst = targetCurrency.trim().toUpperCase();

  if (src === dst) return normalized.price;

  const srcRate = src === 'USD' ? 1 : usdRates[src];
  const dstRate = dst === 'USD' ? 1 : usdRates[dst];

  if (!srcRate || !dstRate || srcRate <= 0 || dstRate <= 0) {
    throw new Error(`Missing ECB FX rate for conversion ${src} -> ${dst}`);
  }

  const amountInUsd = normalized.price / srcRate;
  return amountInUsd * dstRate;
}

export function formatCurrencyValue(price: number, currency: string): string {
  const trimmed = currency.trim();
  if (trimmed === 'GBX' || trimmed === 'GBp') {
    return `${price.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}p`;
  }
  const upper = trimmed.toUpperCase();
  const decimals = upper === 'JPY' ? 0 : 2;
  const symbols: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    CAD: 'C$',
    AUD: 'A$',
    CHF: 'CHF ',
  };
  const prefix = symbols[upper] ?? `${upper} `;
  return `${prefix}${price.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatPct(value: number, showSign = true): string {
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatMultiple(value: number): string {
  return `${value.toFixed(2)}x`;
}

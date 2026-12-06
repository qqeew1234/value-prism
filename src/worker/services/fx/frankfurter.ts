import { SEED_AS_OF_DATE, SEED_ECB_RATE_MAP } from '@/worker/db/seedData';
import type { CacheStore } from '@/worker/lib/cache';

export const FRANKFURTER_ECB_QUOTES = [
  'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'SEK', 'DKK', 'NOK', 'SGD', 'HKD', 'NZD', 'ILS',
] as const;

export function buildFrankfurterEcbUrl(base = 'USD'): string {
  const quotes = FRANKFURTER_ECB_QUOTES.join(',');
  return `https://api.frankfurter.dev/v2/rates?base=${encodeURIComponent(base)}&quotes=${quotes}&providers=ecb`;
}

export interface FxRatesSnapshot {
  baseCurrency: string;
  provider: 'ecb';
  asOfDate: string;
  rates: Record<string, number>;
}

/**
 * Fetches official ECB daily reference rates via Frankfurter API v2 (?providers=ecb pinned).
 * Caches in Cloudflare KV (6h) and gracefully falls back to seeded ECB rates offline.
 */
export async function fetchEcbFxRates(
  cache?: CacheStore,
  fetchImpl: typeof fetch = fetch,
): Promise<FxRatesSnapshot> {
  const cacheKey = 'fx:ecb:USD:latest';
  if (cache) {
    const cached = await cache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as FxRatesSnapshot;
    }
  }

  try {
    const res = await fetchImpl(buildFrankfurterEcbUrl('USD'));
    if (!res.ok) {
      throw new Error(`Frankfurter ECB HTTP ${res.status}`);
    }
    const raw = (await res.json()) as
      | Array<{ base: string; quote: string; rate: number; date: string }>
      | { base?: string; date?: string; rates?: Record<string, number> };

    const rates: Record<string, number> = { USD: 1.0 };
    let asOfDate = SEED_AS_OF_DATE;

    if (Array.isArray(raw)) {
      for (const row of raw) {
        if (row.quote && typeof row.rate === 'number') {
          rates[row.quote.toUpperCase()] = row.rate;
          if (row.date) asOfDate = row.date;
        }
      }
    } else if (raw && raw.rates) {
      Object.assign(rates, raw.rates);
      if (raw.date) asOfDate = raw.date;
    }

    const snapshot: FxRatesSnapshot = {
      baseCurrency: 'USD',
      provider: 'ecb',
      asOfDate,
      rates: { ...SEED_ECB_RATE_MAP, ...rates },
    };

    if (cache) {
      await cache.put(cacheKey, JSON.stringify(snapshot), 21600);
    }
    return snapshot;
  } catch {
    return {
      baseCurrency: 'USD',
      provider: 'ecb',
      asOfDate: SEED_AS_OF_DATE,
      rates: { ...SEED_ECB_RATE_MAP },
    };
  }
}

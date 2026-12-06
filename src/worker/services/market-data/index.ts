import { assertUtcSeconds } from '@/shared/timezone';
import { SEED_LISTINGS, generateDeterministicBarsForListing } from '@/worker/db/seedData';
import type { CacheStore } from '@/worker/lib/cache';
import type { DailyBar, MarketDelayType } from '@/shared/types';

export interface MarketQuote {
  mic: string;
  ticker: string;
  price: number;
  currency: string;
  dayChangePct: number;
  delayType: MarketDelayType;
  asOfUtcSec: number;
  provider: string;
}

export interface MarketDataProvider {
  readonly providerName: string;
  getQuote(mic: string, ticker: string, isSessionOpen?: boolean): Promise<MarketQuote | null>;
  getDailyBars(listingId: string, limit?: number): Promise<DailyBar[]>;
}

/**
 * Primary Commercial Production Adapter: Twelve Data Venture / Enterprise.
 */
export class TwelveDataAdapter implements MarketDataProvider {
  readonly providerName = 'twelve-data';

  constructor(
    private readonly apiKey: string,
    private readonly cache?: CacheStore,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async getQuote(mic: string, ticker: string, isSessionOpen = true): Promise<MarketQuote | null> {
    const cacheKey = `quote:${mic}:${ticker}`;
    if (this.cache) {
      const hit = await this.cache.get(cacheKey);
      if (hit) return JSON.parse(hit) as MarketQuote;
    }

    const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(ticker)}&mic_code=${encodeURIComponent(mic)}&apikey=${encodeURIComponent(this.apiKey)}`;
    const res = await this.fetchImpl(url);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      close?: string;
      percent_change?: string;
      currency?: string;
      timestamp?: number;
      status?: string;
    };
    if (data.status === 'error' || !data.close) return null;

    const quote: MarketQuote = {
      mic,
      ticker,
      price: Number.parseFloat(data.close),
      currency: data.currency ?? 'USD',
      dayChangePct: Number.parseFloat(data.percent_change ?? '0'),
      delayType: mic === 'XNYS' || mic === 'XNAS' ? 'REALTIME_CBOE' : 'DELAYED_15M',
      asOfUtcSec: data.timestamp ?? Math.floor(Date.now() / 1000),
      provider: this.providerName,
    };

    if (this.cache) {
      await this.cache.put(cacheKey, JSON.stringify(quote), isSessionOpen ? 60 : 21600);
    }
    return quote;
  }

  async getDailyBars(listingId: string, limit = 180): Promise<DailyBar[]> {
    const listing = SEED_LISTINGS.find((l) => l.id === listingId);
    if (!listing) return [];

    try {
      const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(listing.localTicker)}&mic_code=${encodeURIComponent(listing.mic)}&interval=1day&outputsize=${limit}&apikey=${encodeURIComponent(this.apiKey)}`;
      const res = await this.fetchImpl(url);
      if (!res.ok) throw new Error(`TwelveData time_series HTTP ${res.status}`);

      const payload = (await res.json()) as {
        status?: string;
        values?: Array<{ datetime: string; open: string; high: string; low: string; close: string; volume?: string }>;
      };
      if (payload.status === 'error' || !payload.values || payload.values.length === 0) {
        throw new Error('TwelveData time_series returned empty values');
      }

      return payload.values
        .map((v) => {
          const iso = v.datetime.includes('T') ? v.datetime : `${v.datetime}T00:00:00Z`;
          return {
            listingId,
            timestampSec: assertUtcSeconds(Math.floor(Date.parse(iso) / 1000)),
            open: Number.parseFloat(v.open),
            high: Number.parseFloat(v.high),
            low: Number.parseFloat(v.low),
            close: Number.parseFloat(v.close),
            volume: Number.parseInt(v.volume ?? '0', 10) || 0,
          };
        })
        .sort((a, b) => a.timestampSec - b.timestampSec);
    } catch {
      return generateDeterministicBarsForListing(listing, limit);
    }
  }
}

/**
 * Local development / fundamentals backfill adapter.
 * Strictly blocked in production unless ALLOW_EODHD_ENTERPRISE === 'true' to prevent commercial display violations.
 */
export class EodhdAdapter implements MarketDataProvider {
  readonly providerName = 'eodhd';

  constructor(
    private readonly apiKey: string,
    environment: string = 'development',
    allowEnterprise: boolean = false,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    if (environment === 'production' && !allowEnterprise) {
      throw new Error(
        'EODHD personal/standard plans prohibit commercial external web display. Set ALLOW_EODHD_ENTERPRISE=true only with a signed Enterprise license.',
      );
    }
  }

  async getQuote(mic: string, ticker: string): Promise<MarketQuote | null> {
    const url = `https://eodhd.com/api/real-time/${encodeURIComponent(ticker)}?api_token=${encodeURIComponent(this.apiKey)}&fmt=json`;
    const res = await this.fetchImpl(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { close?: number; change_p?: number; timestamp?: number };
    if (typeof data.close !== 'number') return null;
    return {
      mic,
      ticker,
      price: data.close,
      currency: 'USD',
      dayChangePct: data.change_p ?? 0,
      delayType: 'DELAYED_15M',
      asOfUtcSec: data.timestamp ?? Math.floor(Date.now() / 1000),
      provider: this.providerName,
    };
  }

  async getDailyBars(listingId: string, limit = 180): Promise<DailyBar[]> {
    const listing = SEED_LISTINGS.find((l) => l.id === listingId);
    if (!listing) return [];

    try {
      const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(listing.localTicker)}&mic_code=${encodeURIComponent(listing.mic)}&interval=1day&outputsize=${limit}&apikey=${encodeURIComponent(this.apiKey)}`;
      const res = await this.fetchImpl(url);
      if (!res.ok) throw new Error(`TwelveData time_series HTTP ${res.status}`);

      const payload = (await res.json()) as {
        status?: string;
        values?: Array<{ datetime: string; open: string; high: string; low: string; close: string; volume?: string }>;
      };
      if (payload.status === 'error' || !payload.values || payload.values.length === 0) {
        throw new Error('TwelveData time_series returned empty values');
      }

      const bars: DailyBar[] = payload.values
        .map((v) => {
          const iso = v.datetime.includes('T') ? v.datetime : `${v.datetime}T00:00:00Z`;
          const timestampSec = assertUtcSeconds(Math.floor(Date.parse(iso) / 1000));
          return {
            listingId,
            timestampSec,
            open: Number.parseFloat(v.open),
            high: Number.parseFloat(v.high),
            low: Number.parseFloat(v.low),
            close: Number.parseFloat(v.close),
            volume: Number.parseInt(v.volume ?? '0', 10) || 0,
          };
        })
        .sort((a, b) => a.timestampSec - b.timestampSec);

      return bars;
    } catch {
      return generateDeterministicBarsForListing(listing, limit);
    }
  }
}

/**
 * Deterministic Mock Adapter for zero-key development, preview, and CI tests.
 */
export class MockMarketDataAdapter implements MarketDataProvider {
  readonly providerName = 'deterministic-mock';

  constructor(private readonly cache?: CacheStore) {}

  async getQuote(mic: string, ticker: string, isSessionOpen = true): Promise<MarketQuote | null> {
    const cacheKey = `quote:${mic}:${ticker}`;
    if (this.cache) {
      const hit = await this.cache.get(cacheKey);
      if (hit) return JSON.parse(hit) as MarketQuote;
    }

    const listing = SEED_LISTINGS.find(
      (l) => l.mic.toUpperCase() === mic.toUpperCase() && l.localTicker.toUpperCase() === ticker.toUpperCase(),
    );
    if (!listing) return null;

    const quote: MarketQuote = {
      mic: listing.mic,
      ticker: listing.localTicker,
      price: listing.lastPrice,
      currency: listing.currency,
      dayChangePct: listing.dayChangePct,
      delayType: listing.delayType,
      asOfUtcSec: Math.floor(Date.now() / 1000),
      provider: this.providerName,
    };

    if (this.cache) {
      await this.cache.put(cacheKey, JSON.stringify(quote), isSessionOpen ? 60 : 21600);
    }
    return quote;
  }

  async getDailyBars(listingId: string, limit = 180): Promise<DailyBar[]> {
    const listing = SEED_LISTINGS.find((l) => l.id === listingId);
    if (!listing) return [];
    return generateDeterministicBarsForListing(listing, limit);
  }
}

export function createMarketDataProvider(
  env: { TWELVE_DATA_API_KEY?: string; EODHD_API_KEY?: string; ENVIRONMENT?: string; ALLOW_EODHD_ENTERPRISE?: string },
  cache?: CacheStore,
): MarketDataProvider {
  if (env.TWELVE_DATA_API_KEY) {
    return new TwelveDataAdapter(env.TWELVE_DATA_API_KEY, cache);
  }
  if (env.EODHD_API_KEY && (env.ENVIRONMENT !== 'production' || env.ALLOW_EODHD_ENTERPRISE === 'true')) {
    return new EodhdAdapter(env.EODHD_API_KEY, env.ENVIRONMENT, env.ALLOW_EODHD_ENTERPRISE === 'true');
  }
  return new MockMarketDataAdapter(cache);
}

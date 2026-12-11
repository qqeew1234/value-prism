import { z } from 'zod';

/** Request/response query & body schemas for the edge API (single source of truth). */
export const AuthSessionBodySchema = z.object({
  email: z.string().email().default('analyst@valueprism.app'),
  displayName: z.string().min(1).max(60).default('Value Analyst'),
  tier: z.enum(['free', 'pro']).default('free'),
});

export const SyncJobBodySchema = z.object({
  stages: z
    .array(
      z.enum([
        'etf_holdings',
        'fx_ecb',
        'quotes',
        'filings',
        'news_gemini',
        'value_trap_refresh',
        'daily_briefing',
      ]),
    )
    .optional(),
  maxReportsRefresh: z.number().int().min(1).max(10).default(3),
  maxQuoteCredits: z.number().int().min(1).max(20).default(7),
  enableLiveEtfCsvFetch: z.boolean().optional(),
  updateExistingOnly: z.boolean().default(true),
});

export const IngestHoldingsBodySchema = z.object({
  // partialRecord: payloads legitimately carry a subset of the 7 anchor ETFs.
  // (Zod v4's z.record(enum, ...) would require every enum key to be present.)
  holdingsCsvByEtf: z
    .partialRecord(
      z.enum(['IWVL', 'XDEV', 'EFV', 'VLUE', 'VTV', 'DFIV', 'AVDV']),
      z.string().min(20).max(6_000_000),
    )
    .refine((obj) => Object.keys(obj).length > 0, {
      message: 'At least one ETF CSV payload is required',
    }),
  updateExistingOnly: z.boolean().default(true),
});

export const ScreenerParamsSchema = z.object({
  countries: z.string().optional(),
  sectors: z.string().optional(),
  regions: z.string().optional(),
  etfs: z.string().optional(),
  styles: z.string().optional(),
  minOverlap: z.coerce.number().int().min(1).max(7).optional(),
  minFScore: z.coerce.number().int().min(0).max(9).optional(),
  maxFwdPe: z.coerce.number().positive().optional(),
  maxPb: z.coerce.number().positive().optional(),
  minFcfYield: z.coerce.number().optional(),
  minShareholderYield: z.coerce.number().optional(),
  thesisStatus: z.enum(['strengthening', 'intact', 'watch_caution', 'value_trap_risk']).optional(),
  currency: z.enum(['NATIVE', 'USD']).default('NATIVE'),
  sortBy: z
    .enum([
      'marketCapUsdBillions',
      'fwdPe',
      'pbRatio',
      'evToCfo',
      'fcfYieldPct',
      'shareholderYieldPct',
      'piotroskiFScore',
      'etfOverlapCount',
      'dayChangePct',
    ])
    .default('marketCapUsdBillions'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  q: z.string().max(80).optional(),
  // NOTE: z.coerce.boolean() would parse the string "false" as true (Boolean("false") === true),
  // silently filtering anonymous screener results to an empty watchlist. Parse explicitly instead.
  watchlistOnly: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : ['true', '1', 'yes'].includes(v.trim().toLowerCase()))),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

export const SearchParamsSchema = z.object({
  q: z.string().max(80).default(''),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const BarsParamsSchema = z.object({
  listingId: z.string().optional(),
  range: z.enum(['1M', '3M', '6M', '1Y']).default('6M'),
  benchmarkEtf: z.string().max(10).optional(),
});

export const PortfolioXRayBodySchema = z.object({
  allocations: z
    .array(
      z.object({
        ticker: z.string().min(1).max(10),
        weightPct: z.number().min(0).max(100),
      }),
    )
    .min(1)
    .max(7),
});

export const CompareParamsSchema = z.object({
  figis: z.string().min(1),
  range: z.enum(['1M', '3M', '6M', '1Y']).default('6M'),
});

export const WireParamsSchema = z.object({
  catalystType: z.string().optional(),
  regime: z.enum(['SEC_EDGAR', 'JP_EDINET', 'UK_RNS', 'EU_ESAP']).optional(),
  country: z.string().optional(),
  sentiment: z.enum(['positive', 'negative', 'mixed', 'neutral']).optional(),
  q: z.string().max(80).optional(),
  // Bounds the (already date-ordered) payload as the news/filings tables grow
  // with daily syncs; totals are returned alongside so clients can label the
  // truncation honestly. Applied after filtering, per list.
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});



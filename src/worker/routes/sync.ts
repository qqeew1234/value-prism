import type { SyncStoreEvidence } from '@/shared/types';
import { logStructured } from '../lib/logger';
import { authorizeSyncTrigger } from '../lib/requestAuth';
import type { InMemoryCacheStore } from '../lib/cache';
import { invalidateHttpCaches } from '../middleware/cache';
import { createMarketDataProvider, readMarketDataQuota } from '../services/market-data';
import { getGeminiMode, isGeminiEnabled } from '../services/gemini/client';
import { ALL_SYNC_STAGES, runDailyUniverseSync } from '../services/sync/pipeline';
import { buildSyncHealthReport } from '../services/sync/health';
import { IngestHoldingsBodySchema, SyncJobBodySchema } from '../schemas';
import { cacheOf, repoOf, twelveDataCaps, type ApiApp } from './helpers';

// The single isolate-local L1 cache instance is owned by index.ts and injected here so
// job handlers can purge exactly the store the HTTP cache middleware reads from.
export function registerSyncRoutes(app: ApiApp, l1HttpCache: InMemoryCacheStore): void {
  app.get('/api/sync/status', async (c) => {
    const repo = repoOf(c);
    const cache = cacheOf(c);
    const recentRuns = await repo.getRecentSyncRuns(8);
    const latestCachedRaw = await cache.get('sync:latest');
    // A corrupt/legacy KV entry must degrade to "no cached run" (mirrors the
    // /api/sync/health handler), never throw a 500 for a status page.
    let latestCached: unknown = null;
    if (latestCachedRaw) {
      try {
        latestCached = JSON.parse(latestCachedRaw);
      } catch {
        latestCached = null;
      }
    }
    const provider = createMarketDataProvider(c.env ?? {}, cache);
    const { dailyCap: tdDailyCap, minuteCap: tdMinCap } = twelveDataCaps(c.env);
    const marketDataQuota = await readMarketDataQuota(cache, tdDailyCap, tdMinCap);

    return c.json({
      cronSchedule: '0 6 * * 1-5',
      stages: ALL_SYNC_STAGES,
      tokenProtected: Boolean(c.env?.SYNC_ADMIN_TOKEN),
      geminiEnabled: isGeminiEnabled(c.env),
      marketDataQuota,
      adapters: {
        etfHoldings: c.env?.SEC_EDGAR_USER_AGENT?.includes('@')
          ? 'sec-nport-live + actions-csv-ingest'
          : 'actions-csv-ingest',
        fx: 'frankfurter-ecb-live',
        marketData: provider.providerName,
        news: c.env?.MARKETAUX_API_KEY ? 'marketaux-live' : 'seeded-fallback',
        secEdgar: c.env?.SEC_EDGAR_USER_AGENT ? 'configured' : 'seeded-fallback',
        japanEdinet: c.env?.EDINET_API_KEY ? 'edinet-v2-live' : 'seeded-fallback',
        gemini: getGeminiMode(c.env),
      },
      latestRun: recentRuns[0] ?? latestCached,
      recentRuns,
    });
  });

  // Per-source sync health for the /sync status page. Derived from recorded sync runs (sync_runs
  // / KV sync:latest) plus latest stored-data evidence; performs no live outbound API pings so
  // metered providers (Twelve Data, Gemini) are never drained by a status check.
  app.get('/api/sync/health', async (c) => {
    const repo = repoOf(c);
    const cache = cacheOf(c);
    const provider = createMarketDataProvider(c.env ?? {}, cache);
    const { dailyCap: tdDailyCap, minuteCap: tdMinCap } = twelveDataCaps(c.env);

    const emptyEvidence = (): SyncStoreEvidence => ({
      fxAsOfDate: null,
      latestFilingAtByRegime: {},
      filingCountByRegime: {},
      latestNewsAt: null,
      latestHoldingAsOf: null,
      latestEtfSyncedAt: null,
      latestSecurityUpdatedAt: null,
      latestBriefingAsOf: null,
      latestValueTrapAt: null,
      counts: { securities: 0, listings: 0, holdings: 0, filings: 0, newsClusters: 0, fxRates: 0, valueTrapReports: 0 },
    });

    let recentRuns: Awaited<ReturnType<typeof repo.getRecentSyncRuns>> = [];
    let evidence: SyncStoreEvidence = emptyEvidence();
    let storageError: string | undefined;
    try {
      [recentRuns, evidence] = await Promise.all([repo.getRecentSyncRuns(10), repo.getSyncEvidence()]);
    } catch {
      // A broken store must surface as a degraded source on this page, not a bare 500.
      storageError = 'storage-evidence-unavailable';
      logStructured('error', 'sync_health_evidence_failed', { hasDb: Boolean(c.env?.DB) });
    }

    if (!storageError && recentRuns.length === 0) {
      const latestCachedRaw = await cache.get('sync:latest').catch(() => null);
      if (latestCachedRaw) {
        try {
          recentRuns = [JSON.parse(latestCachedRaw)];
        } catch {
          // Ignore malformed cache entry; the page simply reports no recorded runs.
        }
      }
    }

    const marketDataQuota = await readMarketDataQuota(cache, tdDailyCap, tdMinCap);

    const report = buildSyncHealthReport({
      now: new Date(),
      recentRuns,
      evidence,
      // GitHub Actions schedules (sync-daily.yml 06:00 stage-by-stage, sync-ishares-csv.yml 06:30),
      // not Cloudflare Worker Cron - the workflows call POST /api/jobs/sync and /api/jobs/ingest-holdings.
      cronSchedule: '0 6 * * 1-5 · 30 6 * * 1-5',
      tokenProtected: Boolean(c.env?.SYNC_ADMIN_TOKEN),
      environment: c.env?.ENVIRONMENT ?? 'development',
      config: {
        hasDb: Boolean(c.env?.DB),
        hasKv: Boolean(c.env?.VALUE_PRISM_KV),
        storageError,
        marketDataProvider: provider.providerName,
        etfHoldingsProvider: c.env?.SEC_EDGAR_USER_AGENT?.includes('@')
          ? 'sec-nport-live + actions-csv-ingest'
          : 'actions-csv-ingest',
        secEdgarProvider: c.env?.SEC_EDGAR_USER_AGENT ? 'configured' : 'seeded-fallback',
        japanEdinetProvider: c.env?.EDINET_API_KEY ? 'edinet-v2-live' : 'seeded-fallback',
        newsProvider: c.env?.MARKETAUX_API_KEY ? 'marketaux-live' : 'seeded-fallback',
        geminiMode: getGeminiMode(c.env),
        hasSecEdgar: Boolean(c.env?.SEC_EDGAR_USER_AGENT?.includes('@')),
        hasEdinet: Boolean(c.env?.EDINET_API_KEY),
        hasMarketaux: Boolean(c.env?.MARKETAUX_API_KEY),
        hasOpenFigi: Boolean(c.env?.OPENFIGI_API_KEY),
        hasLiveEtfCsv: c.env?.ENABLE_LIVE_ETF_CSV === 'true',
        marketDataQuota,
      },
    });

    c.header('Cache-Control', 'no-store');
    return c.json(report);
  });

  app.post('/api/jobs/sync', async (c) => {
    const unauthorized = await authorizeSyncTrigger(c, 'batch sync');
    if (unauthorized) return unauthorized;

    const rawBody = await c.req.json().catch(() => ({}));
    const parsed = SyncJobBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ error: 'Invalid sync job parameters', issues: parsed.error.issues }, 400);
    }

    const result = await runDailyUniverseSync({
      env: c.env ?? {},
      triggerSource: 'manual_api',
      stages: parsed.data.stages,
      maxReportsRefresh: parsed.data.maxReportsRefresh,
      maxQuoteCredits: parsed.data.maxQuoteCredits,
      enableLiveEtfCsvFetch: parsed.data.enableLiveEtfCsvFetch,
      updateExistingOnly: parsed.data.updateExistingOnly,
    });
    await invalidateHttpCaches(l1HttpCache, c.env?.VALUE_PRISM_KV);

    return c.json(result);
  });

  app.post('/api/jobs/ingest-holdings', async (c) => {
    const unauthorized = await authorizeSyncTrigger(c, 'holdings ingestion');
    if (unauthorized) return unauthorized;

    const rawBody = await c.req.json().catch(() => ({}));
    const parsed = IngestHoldingsBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ error: 'Invalid holdings CSV payload', issues: parsed.error.issues }, 400);
    }

    for (const [ticker, csv] of Object.entries(parsed.data.holdingsCsvByEtf)) {
      const head = csv.trimStart().slice(0, 64).toLowerCase();
      if (head.startsWith('<!doctype html') || head.startsWith('<html')) {
        return c.json(
          { error: `Payload for ${ticker} is HTML instead of CSV`, code: 'INVALID_CSV_HTML' },
          422,
        );
      }
    }

    const result = await runDailyUniverseSync({
      env: c.env ?? {},
      triggerSource: 'manual_api',
      stages: ['etf_holdings'],
      syntheticHoldingsCsvByEtf: parsed.data.holdingsCsvByEtf,
      enableLiveEtfCsvFetch: false,
      updateExistingOnly: parsed.data.updateExistingOnly,
    });
    await invalidateHttpCaches(l1HttpCache, c.env?.VALUE_PRISM_KV);

    return c.json(result);
  });
}

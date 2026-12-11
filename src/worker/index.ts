import { Hono, type Context } from 'hono';
import {
  computeFactorPercentiles,
  computePairwiseEtfOverlap,
  computePortfolioXRay,
  medianOfPositive,
} from '@/shared/analytics';
import { getAllExchangeSessionStatuses } from '@/shared/timezone';
import { PUBLISHER_EXCLUSION_DISCLAIMER, UNIVERSE_ATTRIBUTION_NOTICE } from '@/shared/compliance';
import { buildSecurityHeaders } from '@/shared/securityHeaders';
import type { RegionGroup, SyncStoreEvidence, ThesisStatus, ValueStyleTag } from '@/shared/types';
import { ValuePrismRepository } from './db/repository';
import { createCacheStore, InMemoryCacheStore } from './lib/cache';
import { logStructured } from './lib/logger';
import {
  deriveUserId,
  isProductionEnvironment,
  ProductionSecretError,
  resolveSessionSecret,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from './lib/auth';
import type { Env } from './env';
import {
  AuthSessionBodySchema,
  BarsParamsSchema,
  CompareParamsSchema,
  IngestHoldingsBodySchema,
  PortfolioXRayBodySchema,
  ScreenerParamsSchema,
  SearchParamsSchema,
  SyncJobBodySchema,
  WireParamsSchema,
} from './schemas';
import {
  authorizeSyncTrigger,
  getAuthenticatedUser,
  resolveRequestedTier,
} from './lib/requestAuth';
import { createHttpCacheMiddleware, invalidateHttpCaches } from './middleware/cache';
import { buildPrimaryListingMap, buildPrimaryTickerMap } from './lib/listings';

export type { Env };
import { fetchEcbFxRates } from './services/fx/frankfurter';
import {
  createMarketDataProvider,
  DEFAULT_TWELVE_DATA_DAILY_CAP,
  DEFAULT_TWELVE_DATA_MINUTE_CAP,
  readMarketDataQuota,
} from './services/market-data';
import { getGeminiMode, isGeminiEnabled, readModelUsageSummary } from './services/gemini/client';
import {
  MARKETAUX_DAILY_REQUEST_CAP,
  readMarketauxDailyUsage,
} from './services/news/marketauxAdapter';
import { ALLOWED_GEMINI_MODELS } from '@/shared/model-policy';
import { ALL_SYNC_STAGES, runDailyUniverseSync } from './services/sync/pipeline';
import { buildSyncHealthReport } from './services/sync/health';





/** Twelve Data credit caps (env-overridable, shared provider defaults). */
function twelveDataCaps(env: Env | undefined): { dailyCap: number; minuteCap: number } {
  return {
    dailyCap: Number(env?.TWELVE_DATA_DAILY_CAP ?? DEFAULT_TWELVE_DATA_DAILY_CAP),
    minuteCap: Number(env?.TWELVE_DATA_MINUTE_CAP ?? DEFAULT_TWELVE_DATA_MINUTE_CAP),
  };
}

/** Applies the shared security-header policy to a response's header set. */
function applySecurityHeaders(c: Context<{ Bindings: Env }>, target?: Headers): void {
  const headers = buildSecurityHeaders({ production: isProductionEnvironment(c.env) });
  const destination = target ?? c.res.headers;
  for (const [name, value] of Object.entries(headers)) {
    destination.set(name, value);
  }
}

export function createApp() {
  const app = new Hono<{ Bindings: Env }>();

  // Security headers on worker-generated responses. Static asset responses (SPA document,
  // /assets/*) never reach the worker (`run_worker_first: ["/api/*"]`) and get the identical
  // policy from public/_headers - both derive from src/shared/securityHeaders.ts.
  app.use('/api/*', async (c, next) => {
    await next();
    applySecurityHeaders(c);
  });

  // Multi-tier cache for public read endpoints (see middleware/cache.ts).
  const l1HttpCache = new InMemoryCacheStore();
  app.use('/api/*', createHttpCacheMiddleware(l1HttpCache));

  // JSON 404 for unknown API routes (the worker only ever sees /api/*; SPA fallback is handled
  // by Workers Static Assets). Keeps error responses machine-readable for clients and monitors.
  app.notFound((c) => {
    const res = c.json({ error: 'Route not found', code: 'NOT_FOUND', path: c.req.path }, 404);
    applySecurityHeaders(c, res.headers);
    return res;
  });

  // Last-resort error boundary: never leak exception messages (they may embed provider errors,
  // secrets, or SQL) to clients; log a redacted structured event instead.
  app.onError((error, c) => {
    if (error instanceof ProductionSecretError) {
      const res = c.json({ error: error.message, code: 'SESSION_SECRET_REQUIRED' }, 503);
      applySecurityHeaders(c, res.headers);
      return res;
    }
    logStructured('error', 'api_unhandled_error', {
      method: c.req.method,
      path: c.req.path,
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    const res = c.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, 500);
    applySecurityHeaders(c, res.headers);
    return res;
  });

  app.get('/api/health', async (c) => {
    const repo = new ValuePrismRepository(c.env?.DB);
    const cache = createCacheStore(c.env?.VALUE_PRISM_KV);
    const audit = await repo.auditAllowlistCompliance();
    const provider = createMarketDataProvider(c.env ?? {}, cache);
    const { dailyCap: tdDailyCap, minuteCap: tdMinCap } = twelveDataCaps(c.env);
    const [geminiUsage, marketDataQuota, marketauxRequestsUsedToday] = await Promise.all([
      readModelUsageSummary(cache, [...ALLOWED_GEMINI_MODELS]),
      readMarketDataQuota(cache, tdDailyCap, tdMinCap),
      readMarketauxDailyUsage(cache),
    ]);

    return c.json({
      service: 'value-prism',
      status: audit.nonAllowlistedCount === 0 ? 'ok' : 'degraded',
      runtime: 'cloudflare-workers',
      // Deployed edges must set ENVIRONMENT=production (wrangler vars) so Secure cookie flags
      // and fail-closed secret guards activate; surfaced here to make a forgotten var visible.
      environment: c.env?.ENVIRONMENT ?? 'development',
      storage: c.env?.DB ? 'cloudflare-d1' : 'in-memory-seed',
      cache: c.env?.VALUE_PRISM_KV ? 'cloudflare-kv' : 'in-memory',
      marketDataProvider: provider.providerName,
      marketDataQuota,
      geminiEnabled: isGeminiEnabled(c.env),
      geminiMode: getGeminiMode(c.env),
      geminiUsage,
      marketauxUsage: {
        requestsUsedToday: marketauxRequestsUsedToday,
        dailyCap: MARKETAUX_DAILY_REQUEST_CAP,
      },
      universeAudit: audit,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/pulse', async (c) => {
    const repo = new ValuePrismRepository(c.env?.DB);
    const cache = createCacheStore(c.env?.VALUE_PRISM_KV);
    const [etfs, rows, briefing, news, filings, fx] = await Promise.all([
      repo.getAnchorEtfs(),
      repo.getScreenerRows({ currency: 'USD', sortBy: 'marketCapUsdBillions', sortDir: 'desc' }),
      repo.getGlobalBriefing(),
      repo.getNewsClusters(),
      repo.getFilings(undefined, 6),
      fetchEcbFxRates(cache),
    ]);

    return c.json({
      etfs,
      exchangeSessions: getAllExchangeSessionStatuses(),
      briefing,
      treemapSecurities: rows,
      catalystWire: news,
      recentFilings: filings,
      fx,
      compliance: {
        disclaimer: PUBLISHER_EXCLUSION_DISCLAIMER,
        universeNotice: UNIVERSE_ATTRIBUTION_NOTICE,
      },
    });
  });

  app.get('/api/anchor-etfs', async (c) => {
    const repo = new ValuePrismRepository(c.env?.DB);
    const etfs = await repo.getAnchorEtfRibbon();
    return c.json({ etfs, universeNotice: UNIVERSE_ATTRIBUTION_NOTICE });
  });

  app.get('/api/etfs', async (c) => {
    const repo = new ValuePrismRepository(c.env?.DB);
    const [etfs, sectorBreakdownByEtfRaw, consensusSecurities, holdingsCounts, diffs] = await Promise.all([
      repo.getAnchorEtfs(),
      repo.getEtfSectorBreakdown(),
      repo.getConsensusSecurities(3),
      repo.getEtfHoldingsCounts(),
      repo.getRebalancingDiffs(),
    ]);

    const sectorBreakdownByEtf: Record<string, Array<{ sector: string; weightPct: number }>> = {};
    for (const etf of etfs) {
      sectorBreakdownByEtf[etf.ticker] = sectorBreakdownByEtfRaw[etf.ticker] ?? [];
    }

    const consensusIds = consensusSecurities.map((s) => s.id);
    const [consensusListings, consensusHoldingsRows] = await Promise.all([
      repo.getListingsForSecurities(consensusIds),
      repo.getHoldingsForSecurities(consensusIds),
    ]);
    const primaryListingMap = buildPrimaryTickerMap(consensusListings);
    const holdingsBySecurity = new Map<string, Array<{ etfTicker: string; weightPct: number }>>();
    for (const h of consensusHoldingsRows) {
      const rows = holdingsBySecurity.get(h.securityId) ?? [];
      rows.push({ etfTicker: h.etfTicker, weightPct: h.weightPct });
      holdingsBySecurity.set(h.securityId, rows);
    }

    const consensusHoldings = consensusSecurities.map((s) => ({
      ...s,
      primaryTicker: primaryListingMap.get(s.id) ?? '',
      etfWeights: (holdingsBySecurity.get(s.id) ?? []).sort((a, b) => b.weightPct - a.weightPct),
    }));

    const etfsWithCounts = etfs.map((etf) => ({
      ...etf,
      indexedHoldingsCount: holdingsCounts[etf.ticker] ?? 0,
    }));

    return c.json({
      etfs: etfsWithCounts,
      sectorBreakdownByEtf,
      consensusHoldings,
      rebalancingDiffs: diffs,
      universeNotice: UNIVERSE_ATTRIBUTION_NOTICE,
    });
  });

  app.get('/api/etfs/overlap', async (c) => {
    const repo = new ValuePrismRepository(c.env?.DB);
    const [etfs, holdings, securities, listings] = await Promise.all([
      repo.getAnchorEtfs(),
      repo.getAllHoldings(),
      repo.getAllSecurities(),
      repo.getAllListings(),
    ]);
    const primaryTickerBySecId = buildPrimaryTickerMap(listings);
    const overlap = computePairwiseEtfOverlap(etfs, holdings, securities, primaryTickerBySecId);
    return c.json({
      ...overlap,
      universeNotice: UNIVERSE_ATTRIBUTION_NOTICE,
    });
  });

  app.post('/api/etfs/xray', async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const parsed = PortfolioXRayBodySchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid Portfolio X-Ray allocations', issues: parsed.error.issues }, 400);
    }
    const positiveSum = parsed.data.allocations.reduce((acc, a) => acc + (a.weightPct > 0 ? a.weightPct : 0), 0);
    if (positiveSum <= 0) {
      return c.json({ error: 'At least one ETF must have a positive allocation weight' }, 400);
    }

    const repo = new ValuePrismRepository(c.env?.DB);
    const [etfs, holdings, securities, listings] = await Promise.all([
      repo.getAnchorEtfs(),
      repo.getAllHoldings(),
      repo.getAllSecurities(),
      repo.getAllListings(),
    ]);
    const primaryTickerBySecId = buildPrimaryTickerMap(listings);
    const result = computePortfolioXRay(
      parsed.data.allocations,
      etfs,
      holdings,
      securities,
      primaryTickerBySecId,
    );
    if (result.normalizedAllocations.length === 0) {
      return c.json({ error: 'No recognized Anchor ETF tickers in allocations' }, 400);
    }
    return c.json({
      ...result,
      compliance: {
        disclaimer: PUBLISHER_EXCLUSION_DISCLAIMER,
        universeNotice: UNIVERSE_ATTRIBUTION_NOTICE,
      },
    });
  });

  app.get('/api/compare', async (c) => {
    const parsed = CompareParamsSchema.safeParse(c.req.query());
    if (!parsed.success) {
      return c.json({ error: 'Invalid compare query parameters', issues: parsed.error.issues }, 400);
    }
    const figis = Array.from(
      new Set(
        parsed.data.figis
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );
    if (figis.length < 2 || figis.length > 4) {
      return c.json({ error: 'Provide between 2 and 4 unique security FIGIs to compare' }, 400);
    }

    const repo = new ValuePrismRepository(c.env?.DB);
    const items = await repo.getCompareBundle(figis, parsed.data.range);
    if (items.length < 2) {
      return c.json({ error: 'At least 2 valid developed-market securities are required' }, 404);
    }
    return c.json({
      range: parsed.data.range,
      items,
      compliance: {
        disclaimer: PUBLISHER_EXCLUSION_DISCLAIMER,
      },
    });
  });

  app.get('/api/etfs/:ticker', async (c) => {
    const ticker = c.req.param('ticker').trim().toUpperCase();
    const repo = new ValuePrismRepository(c.env?.DB);
    const etf = await repo.getAnchorEtfByTicker(ticker);
    if (!etf) {
      return c.json({ error: `Anchor ETF not found: ${ticker}` }, 404);
    }

    const [peerEtfs, holdings, diffs] = await Promise.all([
      repo.getAnchorEtfs(),
      repo.getHoldingsForEtf(ticker),
      repo.getRebalancingDiffs(ticker),
    ]);
    const securityIds = [...new Set(holdings.map((h) => h.securityId))];
    const [securities, listings, reports] = await Promise.all([
      repo.getSecuritiesByIds(securityIds),
      repo.getListingsForSecurities(securityIds),
      repo.getValueTrapReportsForSecurities(securityIds),
    ]);

    const secMap = new Map(securities.map((s) => [s.id, s]));
    const primaryBySec = buildPrimaryListingMap(listings);

    // Repository returns this ETF's holdings pre-sorted by weight (descending).
    const etfHoldingsRaw = holdings;

    const sectorTotals = new Map<string, number>();
    const countryTotals = new Map<string, { region: string; count: number; weight: number }>();
    let totalWeight = 0;

    const enrichedHoldings = etfHoldingsRaw
      .map((h) => {
        const sec = secMap.get(h.securityId);
        const primary = primaryBySec.get(h.securityId);
        if (!sec || !primary) return null;

        totalWeight += h.weightPct;
        sectorTotals.set(sec.gicsSector, (sectorTotals.get(sec.gicsSector) ?? 0) + h.weightPct);
        const cEntry = countryTotals.get(sec.countryCode) ?? { region: sec.region, count: 0, weight: 0 };
        cEntry.count += 1;
        cEntry.weight += h.weightPct;
        countryTotals.set(sec.countryCode, cEntry);

        return {
          ...sec,
          primaryListing: primary,
          thesisStatus: reports.get(sec.id)?.thesisStatus ?? 'intact',
          weightPct: h.weightPct,
          marketValueUsdMillions: h.marketValueUsdMillions,
          sharesHeld: h.sharesHeld,
          asOfDate: h.asOfDate,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const sectorBreakdown = Array.from(sectorTotals.entries())
      .map(([sector, w]) => ({
        sector,
        weightPct: totalWeight > 0 ? Number(((w / totalWeight) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.weightPct - a.weightPct);

    const countryBreakdown = Array.from(countryTotals.entries())
      .map(([countryCode, info]) => ({
        countryCode,
        region: info.region,
        count: info.count,
        weightPct: totalWeight > 0 ? Number(((info.weight / totalWeight) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.weightPct - a.weightPct);

    const etfDiffs = diffs;

    return c.json({
      etf: { ...etf, indexedHoldingsCount: enrichedHoldings.length },
      sectorBreakdown,
      countryBreakdown,
      holdings: enrichedHoldings,
      rebalancingDiffs: etfDiffs,
      peerEtfs,
      universeNotice: UNIVERSE_ATTRIBUTION_NOTICE,
    });
  });

  app.get('/api/search', async (c) => {
    const parsed = SearchParamsSchema.safeParse(c.req.query());
    if (!parsed.success) {
      return c.json({ error: 'Invalid search parameters', issues: parsed.error.issues }, 400);
    }
    const repo = new ValuePrismRepository(c.env?.DB);
    const [hits, etfs] = await Promise.all([
      repo.searchSecurities(parsed.data.q, parsed.data.limit),
      repo.getAnchorEtfs(),
    ]);
    const needle = parsed.data.q.trim().toLowerCase();
    const etfHits = (
      needle
        ? etfs.filter((e) =>
            `${e.ticker} ${e.name} ${e.issuer} ${e.indexName} ${e.regionScope}`.toLowerCase().includes(needle),
          )
        : etfs.slice(0, 3)
    ).map((e) => ({
      ticker: e.ticker,
      name: e.name,
      issuer: e.issuer,
      strategyType: e.strategyType,
      weightedPe: e.weightedPe,
    }));

    return c.json({
      query: parsed.data.q,
      count: hits.length,
      engine: c.env?.DB ? 'd1-fts5' : 'in-memory',
      hits,
      etfHits,
    });
  });

  app.get('/api/auth/me', async (c) => {
    const geminiEnabled = isGeminiEnabled(c.env);
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({
        authenticated: false,
        user: null,
        geminiEnabled,
      });
    }
    return c.json({
      authenticated: true,
      user,
      geminiEnabled,
    });
  });

  app.post('/api/auth/session', async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const parsed = AuthSessionBodySchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid session request', issues: parsed.error.issues }, 400);
    }

    let sessionSecret: string;
    try {
      sessionSecret = resolveSessionSecret(c.env);
    } catch (error) {
      if (error instanceof ProductionSecretError) {
        return c.json({ error: error.message, code: 'SESSION_SECRET_REQUIRED' }, 503);
      }
      throw error;
    }

    // Pro tier is never self-service: allowlist-gated (or demo identity outside production).
    const tierResolution = resolveRequestedTier(c.env, parsed.data.tier, parsed.data.email);
    const tier = tierResolution.tier;
    const email = parsed.data.email.toLowerCase();
    const userId = await deriveUserId(email);
    const repo = new ValuePrismRepository(c.env?.DB);
    await repo.upsertUser({
      id: userId,
      email,
      displayName: parsed.data.displayName,
      tier,
    });

    const token = await signSessionToken({ userId, email, displayName: parsed.data.displayName, tier }, sessionSecret);

    const secureFlag = isProductionEnvironment(c.env) ? '; Secure' : '';
    c.header(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${secureFlag}`,
    );

    return c.json({
      authenticated: true,
      user: { userId, email, displayName: parsed.data.displayName, tier },
      tierRequested: parsed.data.tier,
      tierDowngraded: tierResolution.downgraded,
    });
  });

  app.delete('/api/auth/session', (c) => {
    const secureFlag = isProductionEnvironment(c.env) ? '; Secure' : '';
    c.header('Set-Cookie', `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`);
    return c.json({ authenticated: false, user: null });
  });

  app.get('/api/watchlist', async (c) => {
    const user = await getAuthenticatedUser(c);
    if (!user) return c.json({ authenticated: false, figis: [] });
    const repo = new ValuePrismRepository(c.env?.DB);
    const figis = await repo.getWatchlistFigis(user.userId);
    return c.json({ authenticated: true, figis });
  });

  app.post('/api/watchlist/:figi', async (c) => {
    const user = await getAuthenticatedUser(c);
    if (!user) return c.json({ error: 'Sign in required to save Watchlist items', code: 'AUTH_REQUIRED' }, 401);
    const repo = new ValuePrismRepository(c.env?.DB);
    const ok = await repo.addWatchlistItem(user.userId, c.req.param('figi'));
    if (!ok) return c.json({ error: 'Security not found in developed universe' }, 404);
    const figis = await repo.getWatchlistFigis(user.userId);
    return c.json({ saved: true, figis });
  });

  app.delete('/api/watchlist/:figi', async (c) => {
    const user = await getAuthenticatedUser(c);
    if (!user) return c.json({ error: 'Sign in required', code: 'AUTH_REQUIRED' }, 401);
    const repo = new ValuePrismRepository(c.env?.DB);
    await repo.removeWatchlistItem(user.userId, c.req.param('figi'));
    const figis = await repo.getWatchlistFigis(user.userId);
    return c.json({ removed: true, figis });
  });

  app.get('/api/screener', async (c) => {
    const parsed = ScreenerParamsSchema.safeParse(c.req.query());
    if (!parsed.success) {
      return c.json({ error: 'Invalid screener query parameters', issues: parsed.error.issues }, 400);
    }
    const p = parsed.data;
    const repo = new ValuePrismRepository(c.env?.DB);
    const cache = createCacheStore(c.env?.VALUE_PRISM_KV);
    const fx = await fetchEcbFxRates(cache);

    let watchlistFigis: string[] | undefined;
    if (p.watchlistOnly) {
      const user = await getAuthenticatedUser(c);
      watchlistFigis = user ? await repo.getWatchlistFigis(user.userId) : [];
    }

    const { rows: pagedRows, totalCount } = await repo.queryScreenerSql(
      {
        countries: p.countries ? p.countries.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : undefined,
        sectors: p.sectors ? p.sectors.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
        regions: p.regions
          ? (p.regions.split(',').map((s) => s.trim()).filter(Boolean) as RegionGroup[])
          : undefined,
        etfs: p.etfs ? p.etfs.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : undefined,
        styles: p.styles ? (p.styles.split(',').map((s) => s.trim()).filter(Boolean) as ValueStyleTag[]) : undefined,
        minOverlap: p.minOverlap,
        minFScore: p.minFScore,
        maxFwdPe: p.maxFwdPe,
        maxPb: p.maxPb,
        minFcfYield: p.minFcfYield,
        minShareholderYield: p.minShareholderYield,
        thesisStatus: p.thesisStatus as ThesisStatus | undefined,
        currency: p.currency,
        sortBy: p.sortBy,
        sortDir: p.sortDir,
        q: p.q,
        watchlistOnly: p.watchlistOnly,
        watchlistFigis,
        limit: p.limit,
        offset: p.offset,
      },
      fx.rates,
    );

    return c.json({
      count: pagedRows.length,
      totalCount,
      limit: p.limit,
      offset: p.offset,
      currency: p.currency,
      fx,
      rows: pagedRows,
    });
  });

  app.get('/api/stocks/:figi', async (c) => {
    const figi = c.req.param('figi');
    const repo = new ValuePrismRepository(c.env?.DB);
    const cache = createCacheStore(c.env?.VALUE_PRISM_KV);
    const security = await repo.getSecurityByIdentifier(figi);
    if (!security) {
      return c.json({ error: `Security not found in developed value universe: ${figi}` }, 404);
    }

    const [secListings, secHoldings, valueTrapReport, secNews, secFilings, fx, sectorSecurities] =
      await Promise.all([
        repo.getListingsForSecurity(security.id),
        repo.getHoldingsForSecurity(security.id),
        repo.getValueTrapReport(security.id),
        repo.getNewsClusters(security.id),
        repo.getFilings(security.id),
        fetchEcbFxRates(cache),
        repo.getSecuritiesBySector(security.gicsSector),
      ]);
    const securities = [...sectorSecurities].sort(
      (a, b) => b.marketCapUsdBillions - a.marketCapUsdBillions,
    );
    // Percentile fallback sample is only needed when the sector cohort is too small.
    const allUniverse = securities.length >= 4 ? securities : await repo.getAllSecurities();
    const peerIds = securities.map((p) => p.id);
    const [listings, reports] = await Promise.all([
      repo.getListingsForSecurities(peerIds),
      repo.getValueTrapReportsForSecurities(peerIds),
    ]);

    const primaryBySec = buildPrimaryListingMap(listings);

    const sectorPeers = securities.map((p) => {
      const primary = primaryBySec.get(p.id);
      return {
        ...p,
        primaryTicker: primary?.localTicker ?? '',
        primaryMic: primary?.mic ?? '',
        thesisStatus: reports.get(p.id)?.thesisStatus ?? 'intact',
      };
    });

    const sectorMedians = {
      fwdPe: medianOfPositive(sectorPeers.map((p) => p.fwdPe)),
      pbRatio: medianOfPositive(sectorPeers.map((p) => p.pbRatio)),
      evToCfo: medianOfPositive(sectorPeers.map((p) => p.evToCfo)),
      fcfYieldPct: medianOfPositive(sectorPeers.map((p) => p.fcfYieldPct)),
      shareholderYieldPct: medianOfPositive(sectorPeers.map((p) => p.shareholderYieldPct)),
    };

    const factorPercentiles = computeFactorPercentiles(security, securities, allUniverse);

    return c.json({
      security,
      listings: secListings,
      etfHoldings: secHoldings,
      valueTrapReport,
      sectorMedians,
      factorPercentiles,
      peers: sectorPeers,
      news: secNews,
      filings: secFilings,
      fx,
    });
  });

  app.get('/api/stocks/:figi/bars', async (c) => {
    const figi = c.req.param('figi');
    const parsed = BarsParamsSchema.safeParse(c.req.query());
    if (!parsed.success) {
      return c.json({ error: 'Invalid bars query parameters', issues: parsed.error.issues }, 400);
    }
    const repo = new ValuePrismRepository(c.env?.DB);
    const result = await repo.getBarsAndMarkers(
      figi,
      parsed.data.listingId,
      parsed.data.range,
      parsed.data.benchmarkEtf,
    );
    if (!result) {
      return c.json({ error: `Bars not found for ${figi}` }, 404);
    }
    return c.json(result);
  });

  app.get('/api/wire', async (c) => {
    const parsed = WireParamsSchema.safeParse(c.req.query());
    if (!parsed.success) {
      return c.json({ error: 'Invalid wire query parameters', issues: parsed.error.issues }, 400);
    }
    const p = parsed.data;
    const repo = new ValuePrismRepository(c.env?.DB);
    const [allNews, allFilings] = await Promise.all([repo.getNewsClusters(), repo.getFilings()]);

    const news = allNews.filter((n) => {
      if (p.catalystType && n.catalystType !== p.catalystType) return false;
      if (p.country && n.countryCode !== p.country.toUpperCase()) return false;
      if (p.sentiment && n.fundamentalImpact !== p.sentiment) return false;
      if (p.q && p.q.trim()) {
        const needle = p.q.trim().toLowerCase();
        if (!`${n.englishHeadline} ${n.securityName} ${n.primaryTicker}`.toLowerCase().includes(needle)) return false;
      }
      return true;
    });

    const filings = allFilings.filter((f) => {
      if (p.regime && f.regime !== p.regime) return false;
      if (p.catalystType && f.catalystTag !== p.catalystType) return false;
      if (p.country && f.countryCode !== p.country.toUpperCase()) return false;
      if (p.q && p.q.trim()) {
        const needle = p.q.trim().toLowerCase();
        if (!`${f.title} ${f.securityName} ${f.primaryTicker} ${f.docCode}`.toLowerCase().includes(needle)) return false;
      }
      return true;
    });

    return c.json({
      news: news.slice(0, p.limit),
      filings: filings.slice(0, p.limit),
      newsTotal: news.length,
      filingsTotal: filings.length,
    });
  });

  app.get('/api/sync/status', async (c) => {
    const repo = new ValuePrismRepository(c.env?.DB);
    const cache = createCacheStore(c.env?.VALUE_PRISM_KV);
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
    const repo = new ValuePrismRepository(c.env?.DB);
    const cache = createCacheStore(c.env?.VALUE_PRISM_KV);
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

    let recentRuns: Awaited<ReturnType<ValuePrismRepository['getRecentSyncRuns']>> = [];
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

  return app;
}

const app = createApp();

// NOTE: no `scheduled` (cron) handler is exported. wrangler.jsonc declares no
// cron triggers — the daily pipeline runs from GitHub Actions
// (sync-daily.yml / sync-ishares-csv.yml POST the /api/jobs/* endpoints),
// which avoids Worker free-tier subrequest/CPU limits. A dead scheduled()
// here previously invited configuring a Worker cron later and double-running
// metered provider syncs (Twelve Data credits, Gemini RPD, Marketaux budget).
export default {
  fetch: app.fetch,
};

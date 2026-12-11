import { getAllExchangeSessionStatuses } from '@/shared/timezone';
import { PUBLISHER_EXCLUSION_DISCLAIMER, UNIVERSE_ATTRIBUTION_NOTICE } from '@/shared/compliance';
import { ALLOWED_GEMINI_MODELS } from '@/shared/model-policy';
import { fetchEcbFxRates } from '../services/fx/frankfurter';
import { createMarketDataProvider, readMarketDataQuota } from '../services/market-data';
import { getGeminiMode, isGeminiEnabled, readModelUsageSummary } from '../services/gemini/client';
import {
  MARKETAUX_DAILY_REQUEST_CAP,
  readMarketauxDailyUsage,
} from '../services/news/marketauxAdapter';
import { cacheOf, repoOf, twelveDataCaps, type ApiApp } from './helpers';

export function registerSystemRoutes(app: ApiApp): void {
  app.get('/api/health', async (c) => {
    const repo = repoOf(c);
    const cache = cacheOf(c);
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
    const repo = repoOf(c);
    const cache = cacheOf(c);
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
}

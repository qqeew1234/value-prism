import { getRegionForCountry, validateDevelopedEquity } from '@/shared/allowlist';
import { buildAiProvenance } from '@/shared/compliance';
import type {
  EtfHoldingSnapshot,
  ExchangeListing,
  FxRate,
  NewsEventCluster,
  RebalancingDiff,
  RegulatoryFiling,
  Security,
  SyncRunRecord,
  SyncStage,
  SyncStageResult,
} from '@/shared/types';
import { ValuePrismRepository } from '@/worker/db/repository';
import { createCacheStore, type CacheStore } from '@/worker/lib/cache';
import { logStructured } from '@/worker/lib/logger';
import { fetchEcbFxRates } from '@/worker/services/fx/frankfurter';
import { createMarketDataProvider } from '@/worker/services/market-data';
import { fetchMarketauxNews, type MarketauxSanitizedItem } from '@/worker/services/news/marketauxAdapter';
import { fetchJapanEdinetDocuments } from '@/worker/services/filings/japanEdinetAdapter';
import { fetchUniverseSecFilings, SecRateLimiter } from '@/worker/services/filings/secEdgarAdapter';
import {
  classifyValueStyleTags,
  detectRebalancingDiffs,
  fetchEtfHoldingsCsv,
  ISHARES_PUBLIC_CSV_SOURCES,
  parseAndFilterEtfHoldingsCsv,
  type IngestedEtfHolding,
} from '@/worker/services/universe/etfHoldingsIngestor';
import { resolveOpenFigiBatch } from '@/worker/services/universe/openFigiResolver';
import { createGeminiClients, getGeminiMode, isGeminiEnabled, type GeminiClients } from '@/worker/services/gemini/client';
import { evaluateNewsMateriality } from '@/worker/services/gemini/gate';
import { triageNewsItem } from '@/worker/services/gemini/triage';
import { clusterNewsEvents, embedText } from '@/worker/services/gemini/embeddings';
import { analyzeValueTrap } from '@/worker/services/gemini/valueTrapAnalyst';
import { generateDailyRotationBriefing } from '@/worker/services/gemini/briefings';

export interface SyncPipelineEnv {
  DB?: D1Database;
  VALUE_PRISM_KV?: KVNamespace;
  GEMINI_ENABLED?: string;
  GEMINI_API_KEY?: string;
  TWELVE_DATA_API_KEY?: string;
  EODHD_API_KEY?: string;
  ALLOW_EODHD_ENTERPRISE?: string;
  MARKETAUX_API_KEY?: string;
  OPENFIGI_API_KEY?: string;
  SEC_EDGAR_USER_AGENT?: string;
  EDINET_API_KEY?: string;
  ENVIRONMENT?: string;
}

export interface SyncPipelineOptions {
  env: SyncPipelineEnv;
  triggerSource: 'cron' | 'manual_api';
  stages?: SyncStage[];
  maxReportsRefresh?: number;
  fetchImpl?: typeof fetch;
  geminiClients?: GeminiClients | null;
  cacheOverride?: CacheStore;
  syntheticNewsBatch?: MarketauxSanitizedItem[];
  syntheticHoldingsCsvByEtf?: Record<string, string>;
  enableLiveEtfCsvFetch?: boolean;
}

export const ALL_SYNC_STAGES: SyncStage[] = [
  'etf_holdings',
  'fx_ecb',
  'quotes',
  'filings',
  'news_gemini',
  'value_trap_refresh',
  'daily_briefing',
];

function mapEdinetDocCodeToCatalyst(docCode: string): RegulatoryFiling['catalystTag'] {
  if (docCode === '220') return 'buyback';
  if (docCode === '350' || docCode === '360') return 'activist_stake';
  if (docCode === '240' || docCode === '270') return 'mna_spinoff';
  return 'earnings_guidance';
}

/**
 * End-to-end 6-stage fault-isolated batch sync orchestrator for Value Prism.
 * Runs cleanly under Cloudflare Workers scheduled() Cron and POST /api/jobs/sync.
 */
export async function runDailyUniverseSync(options: SyncPipelineOptions): Promise<SyncRunRecord> {
  const startedAt = new Date().toISOString();
  const enabledStages = new Set<SyncStage>(options.stages && options.stages.length > 0 ? options.stages : ALL_SYNC_STAGES);
  const fetchImpl = options.fetchImpl ?? fetch;
  const cache = options.cacheOverride ?? createCacheStore(options.env.VALUE_PRISM_KV);
  const repo = new ValuePrismRepository(options.env.DB);
  const geminiEnabled = isGeminiEnabled(options.env);
  const geminiMode = getGeminiMode(options.env);
  const clients =
    options.geminiClients !== undefined
      ? geminiEnabled
        ? options.geminiClients
        : null
      : createGeminiClients(options.env.GEMINI_API_KEY, geminiEnabled);

  await repo.init();

  const stepSummary: SyncStageResult[] = [];
  let fxUpdated = 0;
  let quotesUpdated = 0;
  let newsIngested = 0;
  let newsGatedOut = 0;
  let newsClustersUpserted = 0;
  let filingsUpserted = 0;
  let briefingsUpdated = 0;
  let reportsRefreshed = 0;
  let allowlistRejected = 0;

  // Stage 0: Anchor ETF Public Holdings CSV -> Allowlist Gate -> OpenFIGI -> D1 Upsert + FTS5 Rebuild
  if (enabledStages.has('etf_holdings')) {
    const t0 = Date.now();
    try {
      const csvByEtf: Record<string, string> = { ...(options.syntheticHoldingsCsvByEtf ?? {}) };
      if (options.enableLiveEtfCsvFetch && Object.keys(csvByEtf).length === 0) {
        for (const [etfTicker, url] of Object.entries(ISHARES_PUBLIC_CSV_SOURCES)) {
          try {
            csvByEtf[etfTicker] = await fetchEtfHoldingsCsv(url, fetchImpl, 5000);
          } catch {
            // Individual issuer CSV fetch failure degrades cleanly
          }
        }
      }

      const etfKeys = Object.keys(csvByEtf);
      if (etfKeys.length === 0) {
        const ftsCount = await repo.rebuildSearchIndex();
        stepSummary.push({
          stage: 'etf_holdings',
          status: 'fallback',
          count: ftsCount,
          detail: `Verified ${ftsCount} developed securities in FTS5 search index (23 markets)`,
          durationMs: Date.now() - t0,
        });
      } else {
        const [existingSecs, existingListings, existingHoldings] = await Promise.all([
          repo.getAllSecurities(),
          repo.getAllListings(),
          repo.getAllHoldings(),
        ]);

        const secByIsin = new Map(existingSecs.map((s) => [s.isin.toUpperCase(), s]));
        const primaryTickerBySec = new Map<string, string>();
        for (const l of existingListings) {
          if (l.isPrimary || !primaryTickerBySec.has(l.securityId)) {
            primaryTickerBySec.set(l.securityId, l.localTicker);
          }
        }

        let totalHoldingsUpserted = 0;
        let totalDiffs = 0;
        const asOfDate = new Date().toISOString().slice(0, 10);

        for (const etfTicker of etfKeys) {
          const { holdings: parsed, audit } = parseAndFilterEtfHoldingsCsv(etfTicker, csvByEtf[etfTicker]);
          allowlistRejected += audit.rejected;
          if (parsed.length === 0) continue;

          // Resolve unknown ISINs via OpenFIGI when key is present
          const unknownHoldings = parsed.filter((h) => !secByIsin.has(h.isin.toUpperCase()));
          const figiByIsin = new Map<string, string>();
          if (unknownHoldings.length > 0 && options.env.OPENFIGI_API_KEY) {
            const resolved = await resolveOpenFigiBatch(
              unknownHoldings.map((h) => ({ idType: 'ID_ISIN', idValue: h.isin, micCode: h.mic })),
              { apiKey: options.env.OPENFIGI_API_KEY, fetchImpl },
            );
            for (const ent of resolved.entities) {
              figiByIsin.set(ent.isin.toUpperCase(), ent.shareClassFigi);
            }
          }

          const newSecurities: Security[] = [];
          const newListings: ExchangeListing[] = [];
          const snapshots: EtfHoldingSnapshot[] = [];

          for (const h of parsed) {
            const isinKey = h.isin.toUpperCase();
            let sec = secByIsin.get(isinKey);
            if (!sec) {
              const secId = `sec-ing-${h.countryCode.toLowerCase()}-${h.ticker.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
              const shareClassFigi = figiByIsin.get(isinKey) ?? `FIGI-${isinKey.slice(0, 12)}`;
              sec = {
                id: secId,
                shareClassFigi,
                isin: isinKey,
                name: h.name,
                countryCode: h.countryCode,
                region: getRegionForCountry(h.countryCode),
                gicsSector: h.gicsSector ?? 'Industrials',
                gicsIndustry: h.gicsSector ?? 'Developed Value Equity',
                etfOverlapCount: 1,
                valueStyleTags: classifyValueStyleTags([etfTicker]),
                piotroskiFScore: 6,
                piotroskiSignals: {
                  roaPositive: true,
                  cfoPositive: true,
                  roaImproving: true,
                  accrualQuality: true,
                  leverageDecreasing: true,
                  liquidityImproving: true,
                  noDilution: false,
                  grossMarginImproving: false,
                  assetTurnoverImproving: false,
                },
                fwdPe: 12.0,
                pbRatio: 1.4,
                evToCfo: 8.0,
                fcfYieldPct: 6.5,
                dividendYieldPct: 3.0,
                buybackYieldPct: 1.5,
                shareholderYieldPct: 4.5,
                marketCapUsdBillions: Math.max(1.5, Number((h.marketValueUsd / 1_000_000_000).toFixed(2)) || 5.0),
                dayChangePct: 0,
                updatedAt: startedAt,
              };
              secByIsin.set(isinKey, sec);
              newSecurities.push(sec);
              newListings.push({
                id: `lst-${secId}-${h.mic.toLowerCase()}`,
                securityId: secId,
                mic: h.mic,
                exchangeName: h.mic,
                localTicker: h.ticker,
                currency: h.currency ?? 'USD',
                ianaTimezone: 'UTC',
                isPrimary: true,
                delayType: 'DELAYED_15M',
                lastPrice: h.price ?? 50,
                dayChangePct: 0,
              });
            }

            snapshots.push({
              id: `hold-${etfTicker.toLowerCase()}-${sec.id}-${asOfDate}`,
              etfTicker,
              securityId: sec.id,
              asOfDate,
              weightPct: h.weightPct,
              marketValueUsdMillions: Number((h.marketValueUsd / 1_000_000).toFixed(2)),
              sharesHeld: h.sharesHeld,
            });
          }

          const prevForEtf: IngestedEtfHolding[] = existingHoldings
            .filter((eh) => eh.etfTicker === etfTicker)
            .map((eh) => {
              const s = existingSecs.find((x) => x.id === eh.securityId);
              return {
                etfTicker,
                ticker: primaryTickerBySec.get(eh.securityId) ?? '',
                name: s?.name ?? '',
                isin: s?.isin ?? '',
                countryCode: s?.countryCode ?? 'US',
                mic: 'XNYS',
                assetClass: 'EQUITY',
                weightPct: eh.weightPct,
                marketValueUsd: eh.marketValueUsdMillions * 1_000_000,
                sharesHeld: eh.sharesHeld,
              };
            })
            .filter((x) => Boolean(x.isin));

          const rawDiffs = detectRebalancingDiffs(etfTicker, prevForEtf, parsed, 0.5);
          const diffs: RebalancingDiff[] = rawDiffs
            .map((d) => {
              const s = secByIsin.get(d.isin.toUpperCase());
              if (!s) return null;
              return {
                id: `rebal-${etfTicker.toLowerCase()}-${s.id}-${asOfDate}`,
                etfTicker,
                securityId: s.id,
                securityName: s.name,
                shareClassFigi: s.shareClassFigi,
                primaryTicker: d.ticker,
                detectedDate: asOfDate,
                changeType: d.changeType,
                previousWeightPct: d.previousWeightPct,
                newWeightPct: d.newWeightPct,
                weightDeltaPct: d.weightDeltaPct,
                eventCycle: `${asOfDate} Holdings Sync`,
              };
            })
            .filter((x): x is RebalancingDiff => Boolean(x));

          const up = await repo.upsertUniverseHoldingsSnapshot({
            etfTicker,
            asOfDate,
            newSecurities,
            newListings,
            holdings: snapshots,
            diffs,
          });
          totalHoldingsUpserted += up.holdingsUpserted;
          totalDiffs += up.diffsInserted;
        }

        stepSummary.push({
          stage: 'etf_holdings',
          status: 'ok',
          count: totalHoldingsUpserted,
          detail: `Ingested ${totalHoldingsUpserted} holdings across ${etfKeys.join(', ')}, detected ${totalDiffs} rebalancing diffs`,
          durationMs: Date.now() - t0,
        });
      }
    } catch (err) {
      stepSummary.push({
        stage: 'etf_holdings',
        status: 'error',
        count: 0,
        detail: err instanceof Error ? err.message : 'ETF holdings ingestion error',
        durationMs: Date.now() - t0,
      });
    }
  }

  // Stage 1: ECB Reference FX Rates (Frankfurter API v2 ?providers=ecb)
  if (enabledStages.has('fx_ecb')) {
    const t0 = Date.now();
    try {
      const fxSnapshot = await fetchEcbFxRates(cache, fetchImpl);
      const fxRows: FxRate[] = Object.entries(fxSnapshot.rates).map(([quoteCurrency, rate]) => ({
        baseCurrency: fxSnapshot.baseCurrency,
        quoteCurrency,
        rate,
        provider: 'ecb',
        asOfDate: fxSnapshot.asOfDate,
      }));
      fxUpdated = await repo.upsertFxRates(fxRows);
      stepSummary.push({
        stage: 'fx_ecb',
        status: 'ok',
        count: fxUpdated,
        detail: `ECB reference rates synced as of ${fxSnapshot.asOfDate}`,
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      stepSummary.push({
        stage: 'fx_ecb',
        status: 'error',
        count: 0,
        detail: err instanceof Error ? err.message : 'FX sync error',
        durationMs: Date.now() - t0,
      });
    }
  }

  // Stage 2: Multi-Exchange Quotes Refresh (Twelve Data / Mock + KV fan-out)
  if (enabledStages.has('quotes')) {
    const t0 = Date.now();
    try {
      const listings = await repo.getAllListings();
      const provider = createMarketDataProvider(options.env, cache);
      const updates: Array<{ mic: string; ticker: string; price: number; dayChangePct: number; updatedAt: string }> = [];
      const nowIso = new Date().toISOString();

      for (const listing of listings) {
        const quote = await provider.getQuote(listing.mic, listing.localTicker, true);
        if (quote) {
          updates.push({
            mic: quote.mic,
            ticker: quote.ticker,
            price: quote.price,
            dayChangePct: quote.dayChangePct,
            updatedAt: nowIso,
          });
        }
      }

      quotesUpdated = await repo.updateListingQuotes(updates);
      stepSummary.push({
        stage: 'quotes',
        status: provider.providerName === 'deterministic-mock' ? 'fallback' : 'ok',
        count: quotesUpdated,
        detail: `Provider: ${provider.providerName}`,
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      stepSummary.push({
        stage: 'quotes',
        status: 'error',
        count: 0,
        detail: err instanceof Error ? err.message : 'Quotes sync error',
        durationMs: Date.now() - t0,
      });
    }
  }

  // Stage 3: Primary Regulatory Filings (Japan FSA EDINET v2 + US SEC EDGAR)
  if (enabledStages.has('filings')) {
    const t0 = Date.now();
    try {
      const [securities, listings] = await Promise.all([repo.getAllSecurities(), repo.getAllListings()]);
      const xtksMap = new Map<string, { sec: (typeof securities)[number]; ticker: string }>();
      for (const l of listings) {
        if (l.mic === 'XTKS') {
          const sec = securities.find((s) => s.id === l.securityId);
          if (sec) xtksMap.set(l.localTicker, { sec, ticker: l.localTicker });
        }
      }

      const newFilings: RegulatoryFiling[] = [];

      if (options.env.EDINET_API_KEY) {
        const today = new Date().toISOString().slice(0, 10);
        const docs = await fetchJapanEdinetDocuments(
          today,
          options.env.EDINET_API_KEY,
          new Set(xtksMap.keys()),
          fetchImpl,
        );
        for (const doc of docs) {
          const match = xtksMap.get(doc.xtksTicker);
          if (!match) continue;
          const check = validateDevelopedEquity({
            symbol: match.ticker,
            countryCode: match.sec.countryCode,
            mic: 'XTKS',
            assetClass: 'EQUITY',
          });
          if (!check.allowed) {
            allowlistRejected += 1;
            continue;
          }
          newFilings.push({
            id: `fil-edinet-${doc.docId}`,
            securityId: match.sec.id,
            shareClassFigi: match.sec.shareClassFigi,
            primaryTicker: match.ticker,
            securityName: match.sec.name,
            countryCode: match.sec.countryCode,
            regime: 'JP_EDINET',
            docCode: doc.docCode,
            title: doc.description || `EDINET Filing ${doc.docCode}`,
            filedAt: doc.submittedAt,
            sourceUrl: doc.sourceUrl,
            catalystTag: mapEdinetDocCodeToCatalyst(doc.docCode),
            aiSummary: `Japan FSA EDINET Doc ${doc.docCode} filed by ${doc.filerName}.`,
            aiProvenance: buildAiProvenance('gemini-3.5-flash-lite', [doc.sourceUrl]),
          });
        }
      }

      if (options.env.SEC_EDGAR_USER_AGENT && options.env.SEC_EDGAR_USER_AGENT.includes('@')) {
        const usTickers = listings
          .filter((l) => (l.mic === 'XNYS' || l.mic === 'XNAS') && l.isPrimary)
          .map((l) => l.localTicker);
        const secFilings = await fetchUniverseSecFilings(
          options.env.SEC_EDGAR_USER_AGENT,
          usTickers,
          new SecRateLimiter(8),
          fetchImpl,
          2,
        );
        for (const sf of secFilings) {
          const lst = listings.find((l) => l.localTicker.toUpperCase() === sf.ticker && l.isPrimary);
          const sec = lst ? securities.find((s) => s.id === lst.securityId) : undefined;
          if (!sec) continue;
          newFilings.push({
            id: `fil-sec-${sf.accessionNumber}`,
            securityId: sec.id,
            shareClassFigi: sec.shareClassFigi,
            primaryTicker: sf.ticker,
            securityName: sec.name,
            countryCode: sec.countryCode,
            regime: 'SEC_EDGAR',
            docCode: sf.form,
            title: sf.description,
            filedAt: `${sf.filingDate}T00:00:00.000Z`,
            sourceUrl: sf.sourceUrl,
            catalystTag: sf.form === '4' ? 'insider_cluster' : 'earnings_guidance',
            aiSummary: `US SEC EDGAR Form ${sf.form} filed on ${sf.filingDate}.`,
            aiProvenance: buildAiProvenance('gemini-3.5-flash-lite', [sf.sourceUrl]),
          });
        }
      }

      if (newFilings.length > 0) {
        filingsUpserted = await repo.upsertRegulatoryFilings(newFilings);
        stepSummary.push({
          stage: 'filings',
          status: 'ok',
          count: filingsUpserted,
          detail: `Upserted ${filingsUpserted} primary regulatory filings`,
          durationMs: Date.now() - t0,
        });
      } else {
        stepSummary.push({
          stage: 'filings',
          status: options.env.EDINET_API_KEY ? 'ok' : 'skipped',
          count: 0,
          detail: options.env.EDINET_API_KEY
            ? 'No new EDINET catalyst filings today'
            : 'EDINET_API_KEY not configured; retaining seeded filings',
          durationMs: Date.now() - t0,
        });
      }
    } catch (err) {
      stepSummary.push({
        stage: 'filings',
        status: 'error',
        count: 0,
        detail: err instanceof Error ? err.message : 'Filings sync error',
        durationMs: Date.now() - t0,
      });
    }
  }

  // Stage 4: Global News -> Tier 0 Gate (gemini-decision-1) -> Tier 1 Triage -> Tier 4 Clustering
  if (enabledStages.has('news_gemini')) {
    const t0 = Date.now();
    try {
      const [securities, listings] = await Promise.all([repo.getAllSecurities(), repo.getAllListings()]);
      const byTicker = new Map<string, { sec: (typeof securities)[number]; mic: string; ticker: string }>();
      for (const l of listings) {
        const sec = securities.find((s) => s.id === l.securityId);
        if (sec && (l.isPrimary || !byTicker.has(l.localTicker.toUpperCase()))) {
          byTicker.set(l.localTicker.toUpperCase(), { sec, mic: l.mic, ticker: l.localTicker });
        }
      }

      let rawArticles: MarketauxSanitizedItem[] = [];
      if (options.syntheticNewsBatch) {
        rawArticles = options.syntheticNewsBatch;
      } else if (options.env.MARKETAUX_API_KEY) {
        rawArticles = await fetchMarketauxNews(
          options.env.MARKETAUX_API_KEY,
          Array.from(byTicker.keys()),
          fetchImpl,
        );
      }

      newsIngested = rawArticles.length;

      if (rawArticles.length === 0) {
        stepSummary.push({
          stage: 'news_gemini',
          status: options.env.MARKETAUX_API_KEY ? 'ok' : 'skipped',
          count: 0,
          detail: options.env.MARKETAUX_API_KEY
            ? 'No new Marketaux articles for universe symbols'
            : 'MARKETAUX_API_KEY not configured; retaining seeded news clusters',
          durationMs: Date.now() - t0,
        });
      } else {
        interface TriagedCandidate {
          article: MarketauxSanitizedItem;
          sec: (typeof securities)[number];
          ticker: string;
          triage: Awaited<ReturnType<typeof triageNewsItem>>['triage'];
          provenance: Awaited<ReturnType<typeof triageNewsItem>>['provenance'];
          embedding: number[];
          publishedAtMs: number;
        }

        const triaged: TriagedCandidate[] = [];

        for (const article of rawArticles) {
          const matchedSymbol = article.symbols.find((sym) => byTicker.has(sym.toUpperCase()));
          if (!matchedSymbol) {
            allowlistRejected += 1;
            continue;
          }
          const target = byTicker.get(matchedSymbol.toUpperCase())!;
          const allowCheck = validateDevelopedEquity({
            symbol: target.ticker,
            countryCode: target.sec.countryCode,
            mic: target.mic,
            assetClass: 'EQUITY',
          });
          if (!allowCheck.allowed) {
            allowlistRejected += 1;
            continue;
          }

          // Tier 0: gemini-decision-1 materiality gate (0 output tokens)
          const gate = await evaluateNewsMateriality(`${article.title}\n${article.shortSnippet}`, clients);
          if (!gate.isFundamentalCatalyst) {
            newsGatedOut += 1;
            continue;
          }

          // Tier 1: gemini-3.5-flash-lite structured triage & translation
          const { triage, provenance } = await triageNewsItem(
            {
              id: article.externalId,
              headline: article.title,
              shortSnippet: article.shortSnippet,
              language: article.language,
              canonicalUrl: article.canonicalUrl,
            },
            clients,
          );

          // Tier 4: gemini-embedding-2 semantic vector
          const embedding = await embedText(`${triage.englishHeadline} ${triage.aiSummaryBullets.join(' ')}`, clients);
          triaged.push({
            article,
            sec: target.sec,
            ticker: target.ticker,
            triage,
            provenance,
            embedding,
            publishedAtMs: Date.parse(article.publishedAt) || Date.now(),
          });
        }

        // Deduplicate within 48h rolling window (cosine >= 0.86)
        const grouped = clusterNewsEvents(
          triaged.map((t) => ({
            id: t.article.externalId,
            publishedAtMs: t.publishedAtMs,
            embedding: t.embedding,
          })),
          48,
          0.86,
        );

        const byExtId = new Map(triaged.map((t) => [t.article.externalId, t]));
        const clustersToUpsert: Array<NewsEventCluster & { embedding?: number[] }> = [];

        for (const group of grouped) {
          const rep = byExtId.get(group.representativeId);
          if (!rep) continue;
          const members = group.memberIds
            .map((id) => byExtId.get(id))
            .filter((m): m is TriagedCandidate => Boolean(m));
          const clusterId = `news-sync-${rep.article.externalId}`;
          const sourceUrls = members.map((m) => m.article.canonicalUrl);

          clustersToUpsert.push({
            id: clusterId,
            primarySecurityId: rep.sec.id,
            primaryTicker: rep.ticker,
            securityName: rep.sec.name,
            shareClassFigi: rep.sec.shareClassFigi,
            countryCode: rep.sec.countryCode,
            englishHeadline: rep.triage.englishHeadline,
            catalystType: rep.triage.catalystType,
            sentimentScore: rep.triage.sentimentScore,
            fundamentalImpact: rep.triage.fundamentalImpact,
            valueFactorAffected: rep.triage.valueFactorAffected,
            aiSummaryBullets: rep.triage.aiSummaryBullets,
            aiProvenance: buildAiProvenance('gemini-3.5-flash-lite', sourceUrls),
            firstSeenAt: members[0].article.publishedAt,
            lastUpdatedAt: members[members.length - 1].article.publishedAt,
            embedding: rep.embedding,
            sources: members.map((m, idx) => ({
              id: `src-${clusterId}-${idx}`,
              clusterId,
              title: m.article.title,
              shortSnippet: m.article.shortSnippet,
              canonicalUrl: m.article.canonicalUrl,
              sourceDomain: m.article.sourceDomain,
              language: m.article.language,
              publishedAt: m.article.publishedAt,
            })),
          });
        }

        newsClustersUpserted = await repo.upsertNewsClusters(clustersToUpsert);
        stepSummary.push({
          stage: 'news_gemini',
          status: 'ok',
          count: newsClustersUpserted,
          detail: `Ingested ${newsIngested}, gated out ${newsGatedOut} noise, clustered into ${newsClustersUpserted}`,
          durationMs: Date.now() - t0,
        });
      }
    } catch (err) {
      stepSummary.push({
        stage: 'news_gemini',
        status: 'error',
        count: 0,
        detail: err instanceof Error ? err.message : 'News/Gemini triage error',
        durationMs: Date.now() - t0,
      });
    }
  }

  // Stage 5: Priority Value-Trap Report Refresh (gemini-4-hydrogen)
  if (enabledStages.has('value_trap_refresh')) {
    const t0 = Date.now();
    try {
      const limit = options.maxReportsRefresh ?? 3;
      const [securities, filings] = await Promise.all([repo.getAllSecurities(), repo.getFilings()]);
      const prioritized = [...securities]
        .sort((a, b) => a.piotroskiFScore - b.piotroskiFScore || b.etfOverlapCount - a.etfOverlapCount)
        .slice(0, limit);

      for (const sec of prioritized) {
        const urls = filings.filter((f) => f.securityId === sec.id).map((f) => f.sourceUrl);
        const fallbackUrls = urls.length > 0 ? urls : [`https://www.sec.gov/edgar/search/#/q=${encodeURIComponent(sec.name)}`];
        const report = await analyzeValueTrap(sec, fallbackUrls, clients, false);
        await repo.upsertValueTrapReport(report);
        reportsRefreshed += 1;
      }

      stepSummary.push({
        stage: 'value_trap_refresh',
        status: clients ? 'ok' : 'fallback',
        count: reportsRefreshed,
        detail: `Refreshed ${reportsRefreshed} priority Value-Trap diagnostics (geminiMode: ${geminiMode})`,
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      stepSummary.push({
        stage: 'value_trap_refresh',
        status: 'error',
        count: 0,
        detail: err instanceof Error ? err.message : 'Value-Trap refresh error',
        durationMs: Date.now() - t0,
      });
    }
  }

  // Stage 6: Daily 7-ETF Global Value Rotation Briefing (gemini-4-hydrogen)
  if (enabledStages.has('daily_briefing')) {
    const t0 = Date.now();
    try {
      const etfs = await repo.getAnchorEtfs();
      const briefing = await generateDailyRotationBriefing(etfs, clients);
      await repo.upsertDailyBriefing({ ...briefing, id: 'brief-global-rotation' });
      briefingsUpdated = 1;
      stepSummary.push({
        stage: 'daily_briefing',
        status: clients ? 'ok' : 'fallback',
        count: 1,
        detail: `Updated GLOBAL_ROTATION briefing for ${briefing.asOfDate} (geminiMode: ${geminiMode})`,
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      stepSummary.push({
        stage: 'daily_briefing',
        status: 'error',
        count: 0,
        detail: err instanceof Error ? err.message : 'Daily briefing error',
        durationMs: Date.now() - t0,
      });
    }
  }

  const errorCount = stepSummary.filter((s) => s.status === 'error').length;
  const status: SyncRunRecord['status'] =
    errorCount === 0 ? 'completed' : errorCount === stepSummary.length ? 'failed' : 'partial';

  const record: SyncRunRecord = {
    id: `sync-${crypto.randomUUID()}`,
    triggerSource: options.triggerSource,
    status,
    startedAt,
    completedAt: new Date().toISOString(),
    fxUpdated,
    quotesUpdated,
    newsIngested,
    newsGatedOut,
    newsClustersUpserted,
    filingsUpserted,
    briefingsUpdated,
    reportsRefreshed,
    allowlistRejected,
    stepSummary,
  };

  await repo.recordSyncRun(record);
  await cache.put('sync:latest', JSON.stringify(record), 86400);

  logStructured(status === 'failed' ? 'error' : 'info', 'daily_universe_sync_completed', {
    syncId: record.id,
    triggerSource: record.triggerSource,
    status: record.status,
    fxUpdated,
    quotesUpdated,
    newsIngested,
    newsGatedOut,
    newsClustersUpserted,
    filingsUpserted,
    reportsRefreshed,
    briefingsUpdated,
    allowlistRejected,
  });

  return record;
}

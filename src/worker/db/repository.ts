import { validateDevelopedEquity } from '@/shared/allowlist';
import { convertCurrency, normalizeLondonPence } from '@/shared/currency';
import type {
  AnchorEtf,
  ChartEventMarker,
  DailyBar,
  DailyBriefing,
  EtfHoldingSnapshot,
  ExchangeListing,
  NewsEventCluster,
  NewsSourceArticle,
  RebalancingDiff,
  RegulatoryFiling,
  Security,
  ThesisStatus,
  ValueStyleTag,
  ValueTrapReport,
} from '@/shared/types';
import { ensureBarsForListing, ensureDatabaseReady } from './bootstrap';
import {
  SEED_ANCHOR_ETFS,
  SEED_DAILY_BRIEFINGS,
  SEED_ECB_RATE_MAP,
  SEED_FILINGS,
  SEED_HOLDINGS,
  SEED_LISTINGS,
  SEED_NEWS_CLUSTERS,
  SEED_REBALANCING_DIFFS,
  SEED_SECURITIES,
  SEED_VALUE_TRAP_REPORTS,
  generateDeterministicBarsForListing,
} from './seedData';

export interface ScreenerQuery {
  countries?: string[];
  etfs?: string[];
  styles?: ValueStyleTag[];
  minFScore?: number;
  maxFwdPe?: number;
  maxPb?: number;
  minFcfYield?: number;
  minShareholderYield?: number;
  thesisStatus?: ThesisStatus;
  currency?: 'NATIVE' | 'USD';
  sortBy?: 'marketCapUsdBillions' | 'fwdPe' | 'pbRatio' | 'evToCfo' | 'fcfYieldPct' | 'shareholderYieldPct' | 'piotroskiFScore' | 'etfOverlapCount' | 'dayChangePct';
  sortDir?: 'asc' | 'desc';
  q?: string;
}

export interface ScreenerRow extends Security {
  primaryListing: ExchangeListing;
  etfMemberships: Array<{ etfTicker: string; weightPct: number }>;
  thesisStatus: ThesisStatus;
  displayPrice: number;
  displayCurrency: string;
  normalizedGbpPrice?: number;
}

export class ValuePrismRepository {
  constructor(private readonly db?: D1Database) {}

  async init(): Promise<void> {
    if (this.db) {
      await ensureDatabaseReady(this.db);
    }
  }

  async getAnchorEtfs(): Promise<AnchorEtf[]> {
    if (!this.db) return SEED_ANCHOR_ETFS;
    await this.init();
    const { results } = await this.db.prepare('SELECT * FROM anchor_etfs ORDER BY aum_billions_usd DESC').all<Record<string, unknown>>();
    return results.map((r) => ({
      id: String(r.id),
      ticker: String(r.ticker),
      name: String(r.name),
      issuer: String(r.issuer),
      indexName: String(r.index_name),
      regionScope: String(r.region_scope),
      terPct: Number(r.ter_pct),
      rebalanceFreq: String(r.rebalance_freq),
      strategyType: String(r.strategy_type) as ValueStyleTag,
      aumBillionsUsd: Number(r.aum_billions_usd),
      holdingsCount: Number(r.holdings_count),
      weightedPe: Number(r.weighted_pe),
      weightedPb: Number(r.weighted_pb),
      priceUsd: Number(r.price_usd),
      dayChangePct: Number(r.day_change_pct),
      lastSyncedAt: String(r.last_synced_at),
    }));
  }

  async getAllSecurities(): Promise<Security[]> {
    if (!this.db) return SEED_SECURITIES;
    await this.init();
    const { results } = await this.db.prepare('SELECT * FROM securities ORDER BY market_cap_usd_billions DESC').all<Record<string, unknown>>();
    return results.map((r) => ({
      id: String(r.id),
      shareClassFigi: String(r.share_class_figi),
      isin: String(r.isin),
      name: String(r.name),
      countryCode: String(r.country_code),
      region: String(r.region) as Security['region'],
      gicsSector: String(r.gics_sector),
      gicsIndustry: String(r.gics_industry),
      etfOverlapCount: Number(r.etf_overlap_count),
      valueStyleTags: JSON.parse(String(r.value_style_tags_json)) as ValueStyleTag[],
      piotroskiFScore: Number(r.piotroski_f_score),
      piotroskiSignals: JSON.parse(String(r.piotroski_signals_json)) as Security['piotroskiSignals'],
      fwdPe: Number(r.fwd_pe),
      pbRatio: Number(r.pb_ratio),
      evToCfo: Number(r.ev_to_cfo),
      fcfYieldPct: Number(r.fcf_yield_pct),
      dividendYieldPct: Number(r.dividend_yield_pct),
      buybackYieldPct: Number(r.buyback_yield_pct),
      shareholderYieldPct: Number(r.shareholder_yield_pct),
      marketCapUsdBillions: Number(r.market_cap_usd_billions),
      dayChangePct: Number(r.day_change_pct),
      updatedAt: String(r.updated_at),
    }));
  }

  async getAllListings(): Promise<ExchangeListing[]> {
    if (!this.db) return SEED_LISTINGS;
    await this.init();
    const { results } = await this.db.prepare('SELECT * FROM exchange_listings').all<Record<string, unknown>>();
    return results.map((r) => ({
      id: String(r.id),
      securityId: String(r.security_id),
      mic: String(r.mic),
      exchangeName: String(r.exchange_name),
      localTicker: String(r.local_ticker),
      currency: String(r.currency),
      ianaTimezone: String(r.iana_timezone),
      isPrimary: Number(r.is_primary) === 1,
      delayType: String(r.delay_type) as ExchangeListing['delayType'],
      lastPrice: Number(r.last_price),
      dayChangePct: Number(r.day_change_pct),
    }));
  }

  async getAllHoldings(): Promise<EtfHoldingSnapshot[]> {
    if (!this.db) return SEED_HOLDINGS;
    await this.init();
    const { results } = await this.db.prepare('SELECT * FROM etf_holding_snapshots').all<Record<string, unknown>>();
    return results.map((r) => ({
      id: String(r.id),
      etfTicker: String(r.etf_ticker),
      securityId: String(r.security_id),
      asOfDate: String(r.as_of_date),
      weightPct: Number(r.weight_pct),
      marketValueUsdMillions: Number(r.market_value_usd_millions),
      sharesHeld: Number(r.shares_held),
    }));
  }

  async getRebalancingDiffs(): Promise<RebalancingDiff[]> {
    if (!this.db) return SEED_REBALANCING_DIFFS;
    await this.init();
    const { results } = await this.db.prepare('SELECT * FROM rebalancing_diffs ORDER BY detected_date DESC').all<Record<string, unknown>>();
    return results.map((r) => ({
      id: String(r.id),
      etfTicker: String(r.etf_ticker),
      securityId: String(r.security_id),
      securityName: String(r.security_name),
      shareClassFigi: String(r.share_class_figi),
      primaryTicker: String(r.primary_ticker),
      detectedDate: String(r.detected_date),
      changeType: String(r.change_type) as RebalancingDiff['changeType'],
      previousWeightPct: Number(r.previous_weight_pct),
      newWeightPct: Number(r.new_weight_pct),
      weightDeltaPct: Number(r.weight_delta_pct),
      eventCycle: String(r.event_cycle),
    }));
  }

  async getNewsClusters(securityId?: string): Promise<NewsEventCluster[]> {
    if (!this.db) {
      return securityId ? SEED_NEWS_CLUSTERS.filter((c) => c.primarySecurityId === securityId) : SEED_NEWS_CLUSTERS;
    }
    await this.init();
    const stmt = securityId
      ? this.db.prepare('SELECT * FROM news_event_clusters WHERE primary_security_id = ? ORDER BY last_updated_at DESC').bind(securityId)
      : this.db.prepare('SELECT * FROM news_event_clusters ORDER BY last_updated_at DESC');
    const { results: clusterRows } = await stmt.all<Record<string, unknown>>();
    const { results: sourceRows } = await this.db.prepare('SELECT * FROM news_source_articles').all<Record<string, unknown>>();

    const sourcesByCluster = new Map<string, NewsSourceArticle[]>();
    for (const s of sourceRows) {
      const cid = String(s.cluster_id);
      const list = sourcesByCluster.get(cid) ?? [];
      list.push({
        id: String(s.id),
        clusterId: cid,
        title: String(s.title),
        shortSnippet: String(s.short_snippet),
        canonicalUrl: String(s.canonical_url),
        sourceDomain: String(s.source_domain),
        language: String(s.language),
        publishedAt: String(s.published_at),
      });
      sourcesByCluster.set(cid, list);
    }

    return clusterRows.map((r) => ({
      id: String(r.id),
      primarySecurityId: String(r.primary_security_id),
      primaryTicker: String(r.primary_ticker),
      securityName: String(r.security_name),
      shareClassFigi: String(r.share_class_figi),
      countryCode: String(r.country_code),
      englishHeadline: String(r.english_headline),
      catalystType: String(r.catalyst_type) as NewsEventCluster['catalystType'],
      sentimentScore: Number(r.sentiment_score),
      fundamentalImpact: String(r.fundamental_impact) as NewsEventCluster['fundamentalImpact'],
      valueFactorAffected: String(r.value_factor_affected) as NewsEventCluster['valueFactorAffected'],
      aiSummaryBullets: JSON.parse(String(r.ai_summary_bullets_json)) as string[],
      aiProvenance: JSON.parse(String(r.ai_provenance_json)) as NewsEventCluster['aiProvenance'],
      firstSeenAt: String(r.first_seen_at),
      lastUpdatedAt: String(r.last_updated_at),
      sources: sourcesByCluster.get(String(r.id)) ?? [],
    }));
  }

  async getFilings(securityId?: string): Promise<RegulatoryFiling[]> {
    if (!this.db) {
      return securityId ? SEED_FILINGS.filter((f) => f.securityId === securityId) : SEED_FILINGS;
    }
    await this.init();
    const stmt = securityId
      ? this.db.prepare('SELECT * FROM regulatory_filings WHERE security_id = ? ORDER BY filed_at DESC').bind(securityId)
      : this.db.prepare('SELECT * FROM regulatory_filings ORDER BY filed_at DESC');
    const { results } = await stmt.all<Record<string, unknown>>();
    return results.map((r) => ({
      id: String(r.id),
      securityId: String(r.security_id),
      shareClassFigi: String(r.share_class_figi),
      primaryTicker: String(r.primary_ticker),
      securityName: String(r.security_name),
      countryCode: String(r.country_code),
      regime: String(r.regime) as RegulatoryFiling['regime'],
      docCode: String(r.doc_code),
      title: String(r.title),
      filedAt: String(r.filed_at),
      sourceUrl: String(r.source_url),
      catalystTag: String(r.catalyst_tag) as RegulatoryFiling['catalystTag'],
      insiderClusterCount: r.insider_cluster_count !== null && r.insider_cluster_count !== undefined ? Number(r.insider_cluster_count) : undefined,
      aiSummary: String(r.ai_summary),
      aiProvenance: JSON.parse(String(r.ai_provenance_json)) as RegulatoryFiling['aiProvenance'],
    }));
  }

  async getValueTrapReports(): Promise<Map<string, ValueTrapReport>> {
    if (!this.db) {
      return new Map(SEED_VALUE_TRAP_REPORTS.map((r) => [r.securityId, r]));
    }
    await this.init();
    const { results } = await this.db.prepare('SELECT security_id, report_json FROM value_trap_reports').all<Record<string, unknown>>();
    const map = new Map<string, ValueTrapReport>();
    for (const r of results) {
      map.set(String(r.security_id), JSON.parse(String(r.report_json)) as ValueTrapReport);
    }
    return map;
  }

  async getGlobalBriefing(): Promise<DailyBriefing> {
    if (!this.db) return SEED_DAILY_BRIEFINGS[0];
    await this.init();
    const row = await this.db.prepare("SELECT * FROM daily_briefings WHERE scope = 'GLOBAL_ROTATION' LIMIT 1").first<Record<string, unknown>>();
    if (!row) return SEED_DAILY_BRIEFINGS[0];
    return {
      id: String(row.id),
      scope: String(row.scope),
      title: String(row.title),
      summary: String(row.summary),
      keyTakeaways: JSON.parse(String(row.key_takeaways_json)) as string[],
      sessionHighlights: JSON.parse(String(row.session_highlights_json)) as DailyBriefing['sessionHighlights'],
      aiProvenance: JSON.parse(String(row.ai_provenance_json)) as DailyBriefing['aiProvenance'],
      asOfDate: String(row.as_of_date),
    };
  }

  async getScreenerRows(query: ScreenerQuery, fxRates: Record<string, number> = SEED_ECB_RATE_MAP): Promise<ScreenerRow[]> {
    const [securities, listings, holdings, reports] = await Promise.all([
      this.getAllSecurities(),
      this.getAllListings(),
      this.getAllHoldings(),
      this.getValueTrapReports(),
    ]);

    const listingBySec = new Map<string, ExchangeListing>();
    for (const l of listings) {
      if (l.isPrimary || !listingBySec.has(l.securityId)) {
        listingBySec.set(l.securityId, l);
      }
    }

    const holdingsBySec = new Map<string, Array<{ etfTicker: string; weightPct: number }>>();
    for (const h of holdings) {
      const list = holdingsBySec.get(h.securityId) ?? [];
      list.push({ etfTicker: h.etfTicker, weightPct: h.weightPct });
      holdingsBySec.set(h.securityId, list);
    }

    const rows: ScreenerRow[] = [];
    for (const sec of securities) {
      const primary = listingBySec.get(sec.id);
      if (!primary) continue;
      const etfMemberships = holdingsBySec.get(sec.id) ?? [];
      const report = reports.get(sec.id);
      const thesisStatus: ThesisStatus = report?.thesisStatus ?? 'intact';

      if (query.countries && query.countries.length > 0 && !query.countries.includes(sec.countryCode)) continue;
      if (query.etfs && query.etfs.length > 0 && !etfMemberships.some((m) => query.etfs!.includes(m.etfTicker))) continue;
      if (query.styles && query.styles.length > 0 && !query.styles.some((s) => sec.valueStyleTags.includes(s))) continue;
      if (query.minFScore !== undefined && sec.piotroskiFScore < query.minFScore) continue;
      if (query.maxFwdPe !== undefined && sec.fwdPe > query.maxFwdPe) continue;
      if (query.maxPb !== undefined && sec.pbRatio > query.maxPb) continue;
      if (query.minFcfYield !== undefined && sec.fcfYieldPct < query.minFcfYield) continue;
      if (query.minShareholderYield !== undefined && sec.shareholderYieldPct < query.minShareholderYield) continue;
      if (query.thesisStatus && thesisStatus !== query.thesisStatus) continue;
      if (query.q && query.q.trim()) {
        const needle = query.q.trim().toLowerCase();
        const hay = `${sec.name} ${primary.localTicker} ${sec.shareClassFigi} ${sec.gicsSector} ${sec.countryCode}`.toLowerCase();
        if (!hay.includes(needle)) continue;
      }

      const gbpNorm = normalizeLondonPence(primary.lastPrice, primary.currency);
      const displayCurrency = query.currency === 'USD' ? 'USD' : primary.currency;
      const displayPrice =
        query.currency === 'USD'
          ? Number(convertCurrency(primary.lastPrice, primary.currency, 'USD', fxRates).toFixed(2))
          : primary.lastPrice;

      rows.push({
        ...sec,
        primaryListing: primary,
        etfMemberships: etfMemberships.sort((a, b) => b.weightPct - a.weightPct),
        thesisStatus,
        displayPrice,
        displayCurrency,
        normalizedGbpPrice: gbpNorm.wasPence ? gbpNorm.price : undefined,
      });
    }

    const sortBy = query.sortBy ?? 'marketCapUsdBillions';
    const dir = query.sortDir === 'asc' ? 1 : -1;
    rows.sort((a, b) => (a[sortBy] - b[sortBy]) * dir);
    return rows;
  }

  async getBarsAndMarkers(
    figi: string,
    listingIdParam?: string,
    range: '1M' | '3M' | '6M' | '1Y' = '6M',
  ): Promise<{ listing: ExchangeListing; bars: DailyBar[]; markers: ChartEventMarker[] } | null> {
    const [securities, listings, filings, news, diffs] = await Promise.all([
      this.getAllSecurities(),
      this.getAllListings(),
      this.getFilings(),
      this.getNewsClusters(),
      this.getRebalancingDiffs(),
    ]);

    const sec = securities.find((s) => s.shareClassFigi === figi || s.id === figi);
    if (!sec) return null;

    const secListings = listings.filter((l) => l.securityId === sec.id);
    const listing =
      (listingIdParam ? secListings.find((l) => l.id === listingIdParam) : undefined) ??
      secListings.find((l) => l.isPrimary) ??
      secListings[0];
    if (!listing) return null;

    let allBars: DailyBar[];
    if (this.db) {
      await ensureBarsForListing(this.db, listing.id);
      const { results } = await this.db
        .prepare('SELECT * FROM daily_bars WHERE listing_id = ? ORDER BY timestamp_sec ASC')
        .bind(listing.id)
        .all<Record<string, unknown>>();
      allBars = results.map((r) => ({
        listingId: String(r.listing_id),
        timestampSec: Number(r.timestamp_sec),
        open: Number(r.open),
        high: Number(r.high),
        low: Number(r.low),
        close: Number(r.close),
        volume: Number(r.volume),
      }));
    } else {
      allBars = generateDeterministicBarsForListing(listing, 180);
    }

    const limitByRange: Record<string, number> = { '1M': 22, '3M': 65, '6M': 130, '1Y': 180 };
    const bars = allBars.slice(-(limitByRange[range] ?? 130));
    const barTimes = bars.map((b) => b.timestampSec);

    const snapToNearestBarTime = (isoDate: string): number | null => {
      if (barTimes.length === 0) return null;
      const target = Math.floor(Date.parse(isoDate) / 1000);
      let best = barTimes[barTimes.length - 1];
      let bestDist = Infinity;
      for (const t of barTimes) {
        const d = Math.abs(t - target);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      return best;
    };

    const markers: ChartEventMarker[] = [];

    for (const f of filings.filter((item) => item.securityId === sec.id)) {
      const time = snapToNearestBarTime(f.filedAt);
      if (!time) continue;
      markers.push({
        time,
        position: 'belowBar',
        color: '#1D4ED8',
        shape: 'arrowUp',
        text: `${f.regime.replace('_', ' ')} ${f.docCode}`,
        category: 'filing',
      });
    }

    for (const d of diffs.filter((item) => item.securityId === sec.id)) {
      const time = snapToNearestBarTime(d.detectedDate);
      if (!time) continue;
      markers.push({
        time,
        position: 'aboveBar',
        color: d.weightDeltaPct >= 0 ? '#15803D' : '#B91C1C',
        shape: 'square',
        text: `${d.etfTicker} ${d.changeType === 'ADDED' ? 'Added' : `${d.weightDeltaPct > 0 ? '+' : ''}${d.weightDeltaPct}%`}`,
        category: 'rebalancing',
      });
    }

    for (const n of news.filter((item) => item.primarySecurityId === sec.id)) {
      const time = snapToNearestBarTime(n.firstSeenAt);
      if (!time) continue;
      markers.push({
        time,
        position: n.fundamentalImpact === 'negative' ? 'aboveBar' : 'belowBar',
        color: n.fundamentalImpact === 'negative' ? '#B91C1C' : '#4338CA',
        shape: 'circle',
        text: n.catalystType.replace('_', ' ').toUpperCase(),
        category: n.catalystType === 'buyback' ? 'buyback' : 'catalyst',
      });
    }

    // Deduplicate markers on identical timestamps & sort strictly ascending
    const seen = new Set<string>();
    const uniqueMarkers = markers
      .sort((a, b) => a.time - b.time)
      .filter((m) => {
        const key = `${m.time}-${m.category}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

    return { listing, bars, markers: uniqueMarkers };
  }

  async auditAllowlistCompliance(): Promise<{ totalSecurities: number; nonAllowlistedCount: number }> {
    const [securities, listings] = await Promise.all([this.getAllSecurities(), this.getAllListings()]);
    let nonAllowlistedCount = 0;
    for (const sec of securities) {
      const secListings = listings.filter((l) => l.securityId === sec.id);
      for (const l of secListings) {
        if (!validateDevelopedEquity({ countryCode: sec.countryCode, mic: l.mic, assetClass: 'EQUITY' }).allowed) {
          nonAllowlistedCount += 1;
        }
      }
    }
    return { totalSecurities: securities.length, nonAllowlistedCount };
  }
}

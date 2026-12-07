export type ValueStyleTag =
  | 'sector_relative_value'
  | 'deep_absolute_value'
  | 'small_cap_value'
  | 'cap_weighted_value'
  | 'consensus_global_value';

export type ThesisStatus =
  | 'strengthening'
  | 'intact'
  | 'watch_caution'
  | 'value_trap_risk';

export type CatalystType =
  | 'buyback'
  | 'dividend'
  | 'activist_stake'
  | 'earnings_guidance'
  | 'mna_spinoff'
  | 'governance_reform'
  | 'insider_cluster'
  | 'valuation_rerating'
  | 'macro_fx'
  | 'other';

export type FundamentalImpact = 'positive' | 'negative' | 'mixed' | 'neutral';

export type ValueFactorAffected =
  | 'earnings_pe'
  | 'book_value_pb'
  | 'cashflow_ev_cfo'
  | 'shareholder_yield'
  | 'balance_sheet'
  | 'none';

export type FilingRegime = 'SEC_EDGAR' | 'JP_EDINET' | 'UK_RNS' | 'EU_ESAP';

export type MarketDelayType = 'REALTIME_CBOE' | 'DELAYED_15M' | 'EOD';

export type RegionGroup = 'North America' | 'Western Europe' | 'Asia-Pacific';

export interface AiProvenance {
  aiGenerated: true;
  modelId: string;
  generatedAt: string;
  sourceUrls: string[];
  regulation: 'EU_AI_ACT_ART_50';
  disclosureLabel: string;
}

export interface AnchorEtf {
  id: string;
  ticker: string;
  name: string;
  issuer: string;
  indexName: string;
  regionScope: string;
  terPct: number;
  rebalanceFreq: string;
  strategyType: ValueStyleTag;
  aumBillionsUsd: number;
  holdingsCount: number;
  weightedPe: number;
  weightedPb: number;
  priceUsd: number;
  dayChangePct: number;
  lastSyncedAt: string;
}

export interface ExchangeListing {
  id: string;
  securityId: string;
  mic: string;
  exchangeName: string;
  localTicker: string;
  currency: string;
  ianaTimezone: string;
  isPrimary: boolean;
  delayType: MarketDelayType;
  lastPrice: number;
  dayChangePct: number;
}

export interface PiotroskiSignals {
  roaPositive: boolean;
  cfoPositive: boolean;
  roaImproving: boolean;
  accrualQuality: boolean;
  leverageDecreasing: boolean;
  liquidityImproving: boolean;
  noDilution: boolean;
  grossMarginImproving: boolean;
  assetTurnoverImproving: boolean;
}

export interface Security {
  id: string;
  shareClassFigi: string;
  isin: string;
  name: string;
  countryCode: string;
  region: RegionGroup;
  gicsSector: string;
  gicsIndustry: string;
  etfOverlapCount: number;
  valueStyleTags: ValueStyleTag[];
  piotroskiFScore: number;
  piotroskiSignals: PiotroskiSignals;
  fwdPe: number;
  pbRatio: number;
  evToCfo: number;
  fcfYieldPct: number;
  dividendYieldPct: number;
  buybackYieldPct: number;
  shareholderYieldPct: number;
  marketCapUsdBillions: number;
  dayChangePct: number;
  updatedAt: string;
}

export interface EtfHoldingSnapshot {
  id: string;
  etfTicker: string;
  securityId: string;
  asOfDate: string;
  weightPct: number;
  marketValueUsdMillions: number;
  sharesHeld: number;
}

export interface RebalancingDiff {
  id: string;
  etfTicker: string;
  securityId: string;
  securityName: string;
  shareClassFigi: string;
  primaryTicker: string;
  detectedDate: string;
  changeType: 'ADDED' | 'REMOVED' | 'WEIGHT_INCREASE' | 'WEIGHT_DECREASE';
  previousWeightPct: number;
  newWeightPct: number;
  weightDeltaPct: number;
  eventCycle: string;
}

export interface DailyBar {
  listingId: string;
  timestampSec: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartEventMarker {
  time: number;
  position: 'aboveBar' | 'belowBar';
  color: string;
  shape: 'circle' | 'square' | 'arrowUp' | 'arrowDown';
  text: string;
  category: 'filing' | 'buyback' | 'dividend' | 'rebalancing' | 'catalyst';
}

export interface FxRate {
  baseCurrency: string;
  quoteCurrency: string;
  rate: number;
  provider: 'ecb';
  asOfDate: string;
}

export interface NewsSourceArticle {
  id: string;
  clusterId: string;
  title: string;
  shortSnippet: string;
  canonicalUrl: string;
  sourceDomain: string;
  language: string;
  publishedAt: string;
}

export interface NewsEventCluster {
  id: string;
  primarySecurityId: string;
  primaryTicker: string;
  securityName: string;
  shareClassFigi: string;
  countryCode: string;
  englishHeadline: string;
  catalystType: CatalystType;
  sentimentScore: number;
  fundamentalImpact: FundamentalImpact;
  valueFactorAffected: ValueFactorAffected;
  aiSummaryBullets: string[];
  aiProvenance: AiProvenance;
  firstSeenAt: string;
  lastUpdatedAt: string;
  sources: NewsSourceArticle[];
}

export interface RegulatoryFiling {
  id: string;
  securityId: string;
  shareClassFigi: string;
  primaryTicker: string;
  securityName: string;
  countryCode: string;
  regime: FilingRegime;
  docCode: string;
  title: string;
  filedAt: string;
  sourceUrl: string;
  catalystTag: CatalystType;
  insiderClusterCount?: number;
  aiSummary: string;
  aiProvenance: AiProvenance;
}

export interface ValueTrapReport {
  id: string;
  securityId: string;
  thesisStatus: ThesisStatus;
  bullCaseSummary: string;
  bearCaseAndTrapRisks: string[];
  capitalAllocationScore: 'strong' | 'moderate' | 'weak';
  keyCatalystsNext12m: string[];
  missingContextFlags: string[];
  citations: Array<{
    label: string;
    sourceUrl: string;
    asOfDate: string;
  }>;
  aiProvenance: AiProvenance;
  generatedAt: string;
}

export interface DailyBriefing {
  id: string;
  scope: 'GLOBAL_ROTATION' | string;
  title: string;
  summary: string;
  keyTakeaways: string[];
  sessionHighlights: Array<{
    region: RegionGroup;
    note: string;
  }>;
  aiProvenance: AiProvenance;
  asOfDate: string;
}

export type SyncStage =
  | 'etf_holdings'
  | 'fx_ecb'
  | 'quotes'
  | 'filings'
  | 'news_gemini'
  | 'value_trap_refresh'
  | 'daily_briefing';

export interface SyncStageResult {
  stage: SyncStage;
  status: 'ok' | 'skipped' | 'fallback' | 'error';
  count: number;
  detail: string;
  durationMs: number;
}

export interface SyncRunRecord {
  id: string;
  triggerSource: 'cron' | 'manual_api';
  status: 'completed' | 'partial' | 'failed';
  startedAt: string;
  completedAt: string;
  fxUpdated: number;
  quotesUpdated: number;
  newsIngested: number;
  newsGatedOut: number;
  newsClustersUpserted: number;
  filingsUpserted: number;
  briefingsUpdated: number;
  reportsRefreshed: number;
  allowlistRejected: number;
  stepSummary: SyncStageResult[];
}

export interface EtfSharedHolding {
  securityId: string;
  shareClassFigi: string;
  primaryTicker: string;
  name: string;
  weightA: number;
  weightB: number;
}

export interface EtfPairOverlap {
  etfA: string;
  etfB: string;
  sharedCount: number;
  countOverlapPct: number;
  weightOverlapPct: number;
  sharedHoldings: EtfSharedHolding[];
}

export interface PortfolioXRayAllocation {
  ticker: string;
  weightPct: number;
}

export interface PortfolioXRayHolding {
  securityId: string;
  shareClassFigi: string;
  primaryTicker: string;
  name: string;
  countryCode: string;
  gicsSector: string;
  combinedWeightPct: number;
  contributingEtfs: Array<{ etfTicker: string; contributionPct: number }>;
}

export interface PortfolioXRayResult {
  normalizedAllocations: PortfolioXRayAllocation[];
  weightedTerPct: number;
  weightedPe: number;
  weightedPb: number;
  weightedFScore: number;
  weightedShareholderYieldPct: number;
  uniqueSecuritiesCount: number;
  top10ConcentrationPct: number;
  topHoldings: PortfolioXRayHolding[];
  sectorBreakdown: Array<{ sector: string; weightPct: number }>;
  countryBreakdown: Array<{ countryCode: string; region: RegionGroup; weightPct: number }>;
}

export interface FactorPercentileProfile {
  value: number;
  cashFlow: number;
  quality: number;
  shareholderReturn: number;
  etfConsensus: number;
  scope: 'sector' | 'universe';
  sampleSize: number;
}

export interface SmaPoint {
  timestampSec: number;
  value: number;
}

export interface Range52W {
  low: number;
  high: number;
  current: number;
  positionPct: number;
}

export interface NormalizedReturnPoint {
  timestampSec: number;
  pctReturn: number;
  close: number;
}

export interface CompareSecurityItem {
  security: Security;
  primaryListing: ExchangeListing;
  etfHoldings: EtfHoldingSnapshot[];
  valueTrapReport: ValueTrapReport | null;
  normalizedSeries: NormalizedReturnPoint[];
  periodReturnPct: number;
  rangeHigh: number;
  rangeLow: number;
}

export interface SearchEtfHit {
  ticker: string;
  name: string;
  issuer: string;
  strategyType: ValueStyleTag;
  weightedPe: number;
}

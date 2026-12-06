import { getRegionForCountry, validateDevelopedEquity } from '@/shared/allowlist';
import { buildAiProvenance, enforceEuDsmSnippet } from '@/shared/compliance';
import { assertUtcSeconds } from '@/shared/timezone';
import type {
  AnchorEtf,
  DailyBar,
  DailyBriefing,
  EtfHoldingSnapshot,
  ExchangeListing,
  FxRate,
  NewsEventCluster,
  PiotroskiSignals,
  RebalancingDiff,
  RegulatoryFiling,
  Security,
  ThesisStatus,
  ValueStyleTag,
  ValueTrapReport,
} from '@/shared/types';

export const SEED_AS_OF_DATE = '2026-12-04';
export const SEED_GENERATED_AT = '2026-12-06T06:00:00.000Z';

export const SEED_ECB_FX_RATES: FxRate[] = [
  { baseCurrency: 'USD', quoteCurrency: 'USD', rate: 1.0, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'EUR', rate: 0.942, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'GBP', rate: 0.785, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'JPY', rate: 151.4, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'CAD', rate: 1.398, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'AUD', rate: 1.535, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'CHF', rate: 0.882, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'SEK', rate: 10.88, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'DKK', rate: 7.02, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'NOK', rate: 11.04, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'SGD', rate: 1.34, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'HKD', rate: 7.78, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'NZD', rate: 1.69, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
  { baseCurrency: 'USD', quoteCurrency: 'ILS', rate: 3.65, provider: 'ecb', asOfDate: SEED_AS_OF_DATE },
];

export const SEED_ECB_RATE_MAP: Record<string, number> = Object.fromEntries(
  SEED_ECB_FX_RATES.map((r) => [r.quoteCurrency, r.rate]),
);

export const SEED_ANCHOR_ETFS: AnchorEtf[] = [
  {
    id: 'etf-iwvl',
    ticker: 'IWVL',
    name: 'iShares Edge MSCI World Value Factor UCITS ETF',
    issuer: 'BlackRock',
    indexName: 'MSCI World Enhanced Value Index',
    regionScope: '23 Developed Markets (Global)',
    terPct: 0.25,
    rebalanceFreq: 'Semi-Annual (May / Nov)',
    strategyType: 'sector_relative_value',
    aumBillionsUsd: 6.57,
    holdingsCount: 391,
    weightedPe: 13.14,
    weightedPb: 1.6,
    priceUsd: 48.62,
    dayChangePct: 0.84,
    lastSyncedAt: SEED_GENERATED_AT,
  },
  {
    id: 'etf-xdev',
    ticker: 'XDEV',
    name: 'Xtrackers MSCI World Value UCITS ETF 1C',
    issuer: 'DWS',
    indexName: 'MSCI World Enhanced Value Index',
    regionScope: '23 Developed Markets (Global)',
    terPct: 0.25,
    rebalanceFreq: 'Semi-Annual (May / Nov)',
    strategyType: 'sector_relative_value',
    aumBillionsUsd: 4.68,
    holdingsCount: 390,
    weightedPe: 13.22,
    weightedPb: 1.62,
    priceUsd: 44.18,
    dayChangePct: 0.79,
    lastSyncedAt: SEED_GENERATED_AT,
  },
  {
    id: 'etf-efv',
    ticker: 'EFV',
    name: 'iShares MSCI EAFE Value ETF',
    issuer: 'BlackRock',
    indexName: 'MSCI EAFE Value Index (Net)',
    regionScope: 'Developed ex-US & Canada',
    terPct: 0.29,
    rebalanceFreq: 'Semi-Annual (May / Nov)',
    strategyType: 'deep_absolute_value',
    aumBillionsUsd: 30.31,
    holdingsCount: 384,
    weightedPe: 15.52,
    weightedPb: 1.67,
    priceUsd: 59.44,
    dayChangePct: 0.62,
    lastSyncedAt: SEED_GENERATED_AT,
  },
  {
    id: 'etf-vlue',
    ticker: 'VLUE',
    name: 'iShares MSCI USA Value Factor ETF',
    issuer: 'BlackRock',
    indexName: 'MSCI USA Enhanced Value Index',
    regionScope: 'United States Large/Mid',
    terPct: 0.15,
    rebalanceFreq: 'Semi-Annual (May / Nov)',
    strategyType: 'sector_relative_value',
    aumBillionsUsd: 9.48,
    holdingsCount: 148,
    weightedPe: 14.15,
    weightedPb: 2.52,
    priceUsd: 118.9,
    dayChangePct: 1.12,
    lastSyncedAt: SEED_GENERATED_AT,
  },
  {
    id: 'etf-vtv',
    ticker: 'VTV',
    name: 'Vanguard Value ETF',
    issuer: 'Vanguard',
    indexName: 'CRSP US Large Cap Value Index',
    regionScope: 'United States Large Cap',
    terPct: 0.04,
    rebalanceFreq: 'Quarterly CRSP Sync',
    strategyType: 'cap_weighted_value',
    aumBillionsUsd: 124.6,
    holdingsCount: 332,
    weightedPe: 16.4,
    weightedPb: 2.74,
    priceUsd: 179.35,
    dayChangePct: 0.45,
    lastSyncedAt: SEED_GENERATED_AT,
  },
  {
    id: 'etf-dfiv',
    ticker: 'DFIV',
    name: 'Dimensional International Value ETF',
    issuer: 'Dimensional',
    indexName: 'Active Systematic Developed Value',
    regionScope: 'Developed ex-US (Deep Value)',
    terPct: 0.27,
    rebalanceFreq: 'Daily Active Rule 6c-11',
    strategyType: 'deep_absolute_value',
    aumBillionsUsd: 21.85,
    holdingsCount: 628,
    weightedPe: 12.01,
    weightedPb: 1.24,
    priceUsd: 43.76,
    dayChangePct: 0.91,
    lastSyncedAt: SEED_GENERATED_AT,
  },
  {
    id: 'etf-avdv',
    ticker: 'AVDV',
    name: 'Avantis International Small Cap Value ETF',
    issuer: 'Avantis Investors',
    indexName: 'Active Developed Small-Cap Value',
    regionScope: 'Developed ex-US Small Cap',
    terPct: 0.36,
    rebalanceFreq: 'Daily Active Rule 6c-11',
    strategyType: 'small_cap_value',
    aumBillionsUsd: 19.7,
    holdingsCount: 1240,
    weightedPe: 10.85,
    weightedPb: 1.09,
    priceUsd: 76.28,
    dayChangePct: -0.18,
    lastSyncedAt: SEED_GENERATED_AT,
  },
];

interface RawSeedEquity {
  id: string;
  shareClassFigi: string;
  isin: string;
  name: string;
  countryCode: string;
  gicsSector: string;
  gicsIndustry: string;
  fwdPe: number;
  pbRatio: number;
  evToCfo: number;
  fcfYieldPct: number;
  dividendYieldPct: number;
  buybackYieldPct: number;
  marketCapUsdBillions: number;
  dayChangePct: number;
  piotroskiSignals: PiotroskiSignals;
  thesisStatus: ThesisStatus;
  capitalAllocationScore: 'strong' | 'moderate' | 'weak';
  bullCaseSummary: string;
  bearCaseAndTrapRisks: string[];
  keyCatalystsNext12m: string[];
  missingContextFlags: string[];
  listings: Array<{
    id: string;
    mic: string;
    exchangeName: string;
    localTicker: string;
    currency: string;
    ianaTimezone: string;
    isPrimary: boolean;
    delayType: 'REALTIME_CBOE' | 'DELAYED_15M' | 'EOD';
    lastPrice: number;
    dayChangePct: number;
  }>;
  etfWeights: Record<string, number>;
}

const makeSignals = (bits: [number, number, number, number, number, number, number, number, number]): PiotroskiSignals => ({
  roaPositive: bits[0] === 1,
  cfoPositive: bits[1] === 1,
  roaImproving: bits[2] === 1,
  accrualQuality: bits[3] === 1,
  leverageDecreasing: bits[4] === 1,
  liquidityImproving: bits[5] === 1,
  noDilution: bits[6] === 1,
  grossMarginImproving: bits[7] === 1,
  assetTurnoverImproving: bits[8] === 1,
});

const RAW_EQUITIES: RawSeedEquity[] = [
  {
    id: 'sec-mu',
    shareClassFigi: 'BBG001S5T7X2',
    isin: 'US5951121038',
    name: 'Micron Technology Inc.',
    countryCode: 'US',
    gicsSector: 'Information Technology',
    gicsIndustry: 'Semiconductors',
    fwdPe: 11.4,
    pbRatio: 2.35,
    evToCfo: 8.9,
    fcfYieldPct: 5.8,
    dividendYieldPct: 0.42,
    buybackYieldPct: 1.9,
    marketCapUsdBillions: 121.4,
    dayChangePct: 2.35,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Sector-relative Enhanced Value anchor (13.6% IWVL / 15.9% VLUE) trading at ~11.4x forward earnings as HBM3E/HBM4 mix structurally lifts through-cycle gross margins.',
    bearCaseAndTrapRisks: [
      'Memory capex intensity remains cyclical if hyperscaler AI server digestion slows.',
      'High single-name concentration in MSCI Enhanced Value indices creates rebalancing flow sensitivity in May/Nov.',
    ],
    keyCatalystsNext12m: ['HBM4 qualification ramp', 'Positive free cash flow inflection supporting buybacks'],
    missingContextFlags: ['Next-quarter DRAM contract ASP breakdown not yet filed in 10-Q'],
    listings: [
      { id: 'lst-mu-xnas', mic: 'XNAS', exchangeName: 'NASDAQ', localTicker: 'MU', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: true, delayType: 'REALTIME_CBOE', lastPrice: 109.45, dayChangePct: 2.35 },
    ],
    etfWeights: { IWVL: 13.56, XDEV: 13.41, VLUE: 15.86 },
  },
  {
    id: 'sec-csco',
    shareClassFigi: 'BBG001S5Q076',
    isin: 'US17275R1023',
    name: 'Cisco Systems Inc.',
    countryCode: 'US',
    gicsSector: 'Information Technology',
    gicsIndustry: 'Communications Equipment',
    fwdPe: 15.1,
    pbRatio: 4.75,
    evToCfo: 12.6,
    fcfYieldPct: 6.4,
    dividendYieldPct: 2.84,
    buybackYieldPct: 2.95,
    marketCapUsdBillions: 229.8,
    dayChangePct: 0.68,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'intact',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Recurring software and Splunk security ARR now exceeds 54% of total revenue, supporting a 5.8% total shareholder yield.',
    bearCaseAndTrapRisks: [
      'Legacy campus switching refresh cycle remains uneven across enterprise IT budgets.',
    ],
    keyCatalystsNext12m: ['Splunk cross-sell margin expansion', 'AI ethernet fabric order acceleration'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-csco-xnas', mic: 'XNAS', exchangeName: 'NASDAQ', localTicker: 'CSCO', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: true, delayType: 'REALTIME_CBOE', lastPrice: 57.62, dayChangePct: 0.68 },
    ],
    etfWeights: { IWVL: 2.93, XDEV: 2.89, VLUE: 4.12, VTV: 1.18 },
  },
  {
    id: 'sec-vz',
    shareClassFigi: 'BBG001S5X1C4',
    isin: 'US92343V1044',
    name: 'Verizon Communications Inc.',
    countryCode: 'US',
    gicsSector: 'Communication Services',
    gicsIndustry: 'Integrated Telecom',
    fwdPe: 9.1,
    pbRatio: 1.82,
    evToCfo: 6.8,
    fcfYieldPct: 10.4,
    dividendYieldPct: 6.42,
    buybackYieldPct: 0.0,
    marketCapUsdBillions: 177.2,
    dayChangePct: -0.42,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 1, 0, 1, 0, 0]),
    thesisStatus: 'watch_caution',
    capitalAllocationScore: 'moderate',
    bullCaseSummary: 'High free cash flow yield (10.4%) covers the 6.4% dividend as C-band peak capex rolls off.',
    bearCaseAndTrapRisks: [
      'Net leverage (~2.5x EBITDA) and Frontier acquisition integration limit near-term buyback capacity.',
      'Wireless ARPU growth faces promotional competition from cable MVNOs.',
    ],
    keyCatalystsNext12m: ['Deleveraging toward 2.25x target', 'Fixed Wireless Access (FWA) subscriber milestone'],
    missingContextFlags: ['Updated pro-forma Frontier fiber capex schedule pending FCC closing'],
    listings: [
      { id: 'lst-vz-xnys', mic: 'XNYS', exchangeName: 'NYSE', localTicker: 'VZ', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: true, delayType: 'REALTIME_CBOE', lastPrice: 42.15, dayChangePct: -0.42 },
    ],
    etfWeights: { IWVL: 2.06, XDEV: 2.01, VLUE: 2.98, VTV: 0.94 },
  },
  {
    id: 'sec-jpm',
    shareClassFigi: 'BBG001S5SJG6',
    isin: 'US46625H1005',
    name: 'JPMorgan Chase & Co.',
    countryCode: 'US',
    gicsSector: 'Financials',
    gicsIndustry: 'Diversified Banks',
    fwdPe: 13.4,
    pbRatio: 2.05,
    evToCfo: 0.0,
    fcfYieldPct: 7.2,
    dividendYieldPct: 2.15,
    buybackYieldPct: 3.1,
    marketCapUsdBillions: 682.5,
    dayChangePct: 1.05,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Fortress CET1 capital (~15.3%) and industry-leading 20%+ ROTCE enable sustained buybacks and market share gains in CIB.',
    bearCaseAndTrapRisks: [
      'Net interest income normalization if short-term rates decline faster than deposit repricing.',
    ],
    keyCatalystsNext12m: ['Basel III Endgame finalization', 'Investment banking fee rebound'],
    missingContextFlags: ['GICS Financials (40): MSCI Enhanced Value applies Fwd P/E and P/B only (EV/CFO excluded)'],
    listings: [
      { id: 'lst-jpm-xnys', mic: 'XNYS', exchangeName: 'NYSE', localTicker: 'JPM', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: true, delayType: 'REALTIME_CBOE', lastPrice: 242.8, dayChangePct: 1.05 },
    ],
    etfWeights: { VTV: 3.42, VLUE: 1.92, IWVL: 1.24 },
  },
  {
    id: 'sec-cvx',
    shareClassFigi: 'BBG001S5PMX1',
    isin: 'US1667641005',
    name: 'Chevron Corporation',
    countryCode: 'US',
    gicsSector: 'Energy',
    gicsIndustry: 'Integrated Oil & Gas',
    fwdPe: 13.8,
    pbRatio: 1.76,
    evToCfo: 8.1,
    fcfYieldPct: 7.5,
    dividendYieldPct: 4.18,
    buybackYieldPct: 4.85,
    marketCapUsdBillions: 281.4,
    dayChangePct: 0.54,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 1, 1, 1, 0, 1]),
    thesisStatus: 'intact',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Permian and TCO expansion drive 9.0% combined shareholder yield with sub-$50/bbl dividend breakeven.',
    bearCaseAndTrapRisks: [
      'Crude oil price volatility and Guyana arbitration timelines can weigh on near-term multiple expansion.',
    ],
    keyCatalystsNext12m: ['TCO Future Growth Project cash flow ramp', '$17.5B annual buyback run-rate'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-cvx-xnys', mic: 'XNYS', exchangeName: 'NYSE', localTicker: 'CVX', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: true, delayType: 'REALTIME_CBOE', lastPrice: 156.9, dayChangePct: 0.54 },
    ],
    etfWeights: { VTV: 1.62, VLUE: 1.84, IWVL: 1.12, XDEV: 1.09 },
  },
  {
    id: 'sec-gm',
    shareClassFigi: 'BBG001S9B9K1',
    isin: 'US37045V1008',
    name: 'General Motors Company',
    countryCode: 'US',
    gicsSector: 'Consumer Discretionary',
    gicsIndustry: 'Automobiles',
    fwdPe: 5.4,
    pbRatio: 0.84,
    evToCfo: 4.3,
    fcfYieldPct: 16.2,
    dividendYieldPct: 0.92,
    buybackYieldPct: 11.4,
    marketCapUsdBillions: 59.8,
    dayChangePct: 1.62,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 0, 1, 1, 1, 1]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Aggressive share count reduction (>25% retired since 2023) paired with resilient North American truck margins at 5.4x forward P/E.',
    bearCaseAndTrapRisks: [
      'EV unit profitability and tariff exposure on Mexican/Canadian assembly plants remain key bear points.',
    ],
    keyCatalystsNext12m: ['Additional $6B buyback authorization execution', 'EV variable profit breakeven'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-gm-xnys', mic: 'XNYS', exchangeName: 'NYSE', localTicker: 'GM', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: true, delayType: 'REALTIME_CBOE', lastPrice: 53.75, dayChangePct: 1.62 },
    ],
    etfWeights: { IWVL: 1.48, XDEV: 1.44, VLUE: 2.15, VTV: 0.42 },
  },
  {
    id: 'sec-7203',
    shareClassFigi: 'BBG001S5K8S5',
    isin: 'JP3633400001',
    name: 'Toyota Motor Corporation',
    countryCode: 'JP',
    gicsSector: 'Consumer Discretionary',
    gicsIndustry: 'Automobiles',
    fwdPe: 8.9,
    pbRatio: 1.04,
    evToCfo: 7.4,
    fcfYieldPct: 6.9,
    dividendYieldPct: 3.12,
    buybackYieldPct: 2.85,
    marketCapUsdBillions: 254.2,
    dayChangePct: 1.38,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Consensus Global Value leader across IWVL, XDEV, EFV, and DFIV; hybrid powertrain dominance and TSE cross-shareholding unwinds drive ROE expansion.',
    bearCaseAndTrapRisks: [
      'JPY appreciation reduces export translation tailwinds; China JV volume pressure persists.',
    ],
    keyCatalystsNext12m: ['EDINET monthly buyback execution (¥1.2T program)', 'Strategic cross-shareholding divestments'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-7203-xtks', mic: 'XTKS', exchangeName: 'Tokyo SE', localTicker: '7203', currency: 'JPY', ianaTimezone: 'Asia/Tokyo', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 2845, dayChangePct: 1.38 },
      { id: 'lst-tm-xnys', mic: 'XNYS', exchangeName: 'NYSE (ADR)', localTicker: 'TM', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: false, delayType: 'REALTIME_CBOE', lastPrice: 187.9, dayChangePct: 1.31 },
    ],
    etfWeights: { IWVL: 1.78, XDEV: 1.74, EFV: 2.41, DFIV: 2.05 },
  },
  {
    id: 'sec-8306',
    shareClassFigi: 'BBG001S5N6F8',
    isin: 'JP3902900004',
    name: 'Mitsubishi UFJ Financial Group',
    countryCode: 'JP',
    gicsSector: 'Financials',
    gicsIndustry: 'Diversified Banks',
    fwdPe: 11.2,
    pbRatio: 1.02,
    evToCfo: 0.0,
    fcfYieldPct: 6.1,
    dividendYieldPct: 3.35,
    buybackYieldPct: 2.4,
    marketCapUsdBillions: 142.6,
    dayChangePct: 1.94,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 0, 1]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Direct beneficiary of BOJ monetary policy normalization and domestic loan spread expansion while trading near 1.0x book value.',
    bearCaseAndTrapRisks: [
      'JGB unrealized bond losses if long-end yields spike abruptly.',
    ],
    keyCatalystsNext12m: ['BOJ policy rate normalization', 'Accelerated policy-shareholding sales'],
    missingContextFlags: ['GICS Financials (40): EV/CFO excluded by MSCI Enhanced Value methodology'],
    listings: [
      { id: 'lst-8306-xtks', mic: 'XTKS', exchangeName: 'Tokyo SE', localTicker: '8306', currency: 'JPY', ianaTimezone: 'Asia/Tokyo', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 1842, dayChangePct: 1.94 },
    ],
    etfWeights: { IWVL: 1.16, XDEV: 1.12, EFV: 1.88, DFIV: 1.54 },
  },
  {
    id: 'sec-8058',
    shareClassFigi: 'BBG001S5M2X4',
    isin: 'JP3898400001',
    name: 'Mitsubishi Corporation',
    countryCode: 'JP',
    gicsSector: 'Industrials',
    gicsIndustry: 'Trading Companies & Distributors',
    fwdPe: 11.8,
    pbRatio: 1.18,
    evToCfo: 9.2,
    fcfYieldPct: 6.4,
    dividendYieldPct: 3.62,
    buybackYieldPct: 3.8,
    marketCapUsdBillions: 74.8,
    dayChangePct: 0.72,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'intact',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Progressive dividend policy and disciplined ¥500B buybacks backed by diversified LNG, metallurgical coal, and consumer infrastructure cash flows.',
    bearCaseAndTrapRisks: [
      'Metallurgical coal price normalization reduces resource-segment windfall earnings.',
    ],
    keyCatalystsNext12m: ['Mid-term capital allocation update', 'LNG Canada first cargo cash flow'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-8058-xtks', mic: 'XTKS', exchangeName: 'Tokyo SE', localTicker: '8058', currency: 'JPY', ianaTimezone: 'Asia/Tokyo', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 2812, dayChangePct: 0.72 },
    ],
    etfWeights: { EFV: 1.15, DFIV: 1.32, IWVL: 0.88, AVDV: 0.64 },
  },
  {
    id: 'sec-shel',
    shareClassFigi: 'BBG001S5V8V9',
    isin: 'GB00BP6MXD84',
    name: 'Shell plc',
    countryCode: 'GB',
    gicsSector: 'Energy',
    gicsIndustry: 'Integrated Oil & Gas',
    fwdPe: 8.6,
    pbRatio: 1.09,
    evToCfo: 4.8,
    fcfYieldPct: 12.1,
    dividendYieldPct: 4.12,
    buybackYieldPct: 6.45,
    marketCapUsdBillions: 208.5,
    dayChangePct: 1.14,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Top Consensus Global Value holding (IWVL + XDEV + EFV + DFIV); $3.5B quarterly buyback cadence delivers >10.5% shareholder yield at ~4.8x EV/CFO.',
    bearCaseAndTrapRisks: [
      'European refining margin compression and LNG trading normalization vs 2022–2024 highs.',
    ],
    keyCatalystsNext12m: ['Quarterly $3.5B buyback continuation', 'Integrated Gas volume growth'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-shel-xlon', mic: 'XLON', exchangeName: 'London SE', localTicker: 'SHEL', currency: 'GBX', ianaTimezone: 'Europe/London', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 2584.5, dayChangePct: 1.14 },
      { id: 'lst-shel-xams', mic: 'XAMS', exchangeName: 'Euronext AMS', localTicker: 'SHELL', currency: 'EUR', ianaTimezone: 'Europe/Amsterdam', isPrimary: false, delayType: 'DELAYED_15M', lastPrice: 31.02, dayChangePct: 1.09 },
      { id: 'lst-shel-xnys', mic: 'XNYS', exchangeName: 'NYSE (ADR)', localTicker: 'SHEL', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: false, delayType: 'REALTIME_CBOE', lastPrice: 65.85, dayChangePct: 1.18 },
    ],
    etfWeights: { IWVL: 1.38, XDEV: 1.35, EFV: 3.12, DFIV: 3.84 },
  },
  {
    id: 'sec-hsba',
    shareClassFigi: 'BBG001S5RJ01',
    isin: 'GB0005405286',
    name: 'HSBC Holdings plc',
    countryCode: 'GB',
    gicsSector: 'Financials',
    gicsIndustry: 'Diversified Banks',
    fwdPe: 7.9,
    pbRatio: 0.98,
    evToCfo: 0.0,
    fcfYieldPct: 9.4,
    dividendYieldPct: 6.18,
    buybackYieldPct: 4.5,
    marketCapUsdBillions: 171.3,
    dayChangePct: 0.88,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 0, 0]),
    thesisStatus: 'intact',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Mid-teens RoTE and Hong Kong/UK deposit franchise support >10% combined dividend + buyback yield below 1.0x tangible book.',
    bearCaseAndTrapRisks: [
      'Greater China commercial real estate credit provisions and geopolitical headline risk.',
    ],
    keyCatalystsNext12m: ['Organizational simplification cost savings', '$3B quarterly buyback roll'],
    missingContextFlags: ['GICS Financials (40): EV/CFO excluded by MSCI Enhanced Value methodology'],
    listings: [
      { id: 'lst-hsba-xlon', mic: 'XLON', exchangeName: 'London SE', localTicker: 'HSBA', currency: 'GBX', ianaTimezone: 'Europe/London', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 742.6, dayChangePct: 0.88 },
    ],
    etfWeights: { EFV: 2.74, DFIV: 2.12, IWVL: 0.96, XDEV: 0.94 },
  },
  {
    id: 'sec-bp',
    shareClassFigi: 'BBG001S5PHR2',
    isin: 'GB0007980591',
    name: 'BP p.l.c.',
    countryCode: 'GB',
    gicsSector: 'Energy',
    gicsIndustry: 'Integrated Oil & Gas',
    fwdPe: 8.1,
    pbRatio: 1.08,
    evToCfo: 4.5,
    fcfYieldPct: 10.2,
    dividendYieldPct: 5.84,
    buybackYieldPct: 5.2,
    marketCapUsdBillions: 81.2,
    dayChangePct: -1.12,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 0, 0, 1, 0, 0]),
    thesisStatus: 'value_trap_risk',
    capitalAllocationScore: 'weak',
    bullCaseSummary: 'Deep headline discount (8.1x P/E) with potential strategic pivot back toward upstream oil & gas.',
    bearCaseAndTrapRisks: [
      'Higher net debt ratio than peers (Shell/TotalEnergies) forces buyback pace review if Brent dips below $70.',
      'Repeated strategy shifts between renewables and hydrocarbons erode capital allocation credibility.',
    ],
    keyCatalystsNext12m: ['Capital Markets Day leverage & capex reset', 'Non-core divestment proceeds'],
    missingContextFlags: ['2027 upstream production guidance awaiting Capital Markets Day update'],
    listings: [
      { id: 'lst-bp-xlon', mic: 'XLON', exchangeName: 'London SE', localTicker: 'BP.', currency: 'GBX', ianaTimezone: 'Europe/London', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 394.2, dayChangePct: -1.12 },
    ],
    etfWeights: { EFV: 1.24, DFIV: 1.48, IWVL: 0.62 },
  },
  {
    id: 'sec-tte',
    shareClassFigi: 'BBG001S5W4K1',
    isin: 'FR0000120271',
    name: 'TotalEnergies SE',
    countryCode: 'FR',
    gicsSector: 'Energy',
    gicsIndustry: 'Integrated Oil & Gas',
    fwdPe: 7.8,
    pbRatio: 1.15,
    evToCfo: 4.6,
    fcfYieldPct: 11.4,
    dividendYieldPct: 5.42,
    buybackYieldPct: 5.1,
    marketCapUsdBillions: 138.9,
    dayChangePct: 0.76,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 0, 1]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Low-cost upstream portfolio + integrated LNG/power growth delivers 10.5% shareholder yield with lowest gearing among European majors.',
    bearCaseAndTrapRisks: [
      'French corporate tax surcharge proposals and European windfall tax policy uncertainty.',
    ],
    keyCatalystsNext12m: ['US primary listing dual-liquidity review', '$2B/quarter buyback continuity'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-tte-xpar', mic: 'XPAR', exchangeName: 'Euronext Paris', localTicker: 'TTE', currency: 'EUR', ianaTimezone: 'Europe/Paris', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 56.85, dayChangePct: 0.76 },
      { id: 'lst-tte-xnys', mic: 'XNYS', exchangeName: 'NYSE (ADR)', localTicker: 'TTE', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: false, delayType: 'REALTIME_CBOE', lastPrice: 60.35, dayChangePct: 0.71 },
    ],
    etfWeights: { DFIV: 2.19, EFV: 2.28, IWVL: 1.14, XDEV: 1.11 },
  },
  {
    id: 'sec-bnp',
    shareClassFigi: 'BBG001S5PH64',
    isin: 'FR0000131104',
    name: 'BNP Paribas SA',
    countryCode: 'FR',
    gicsSector: 'Financials',
    gicsIndustry: 'Diversified Banks',
    fwdPe: 6.4,
    pbRatio: 0.58,
    evToCfo: 0.0,
    fcfYieldPct: 11.8,
    dividendYieldPct: 7.45,
    buybackYieldPct: 1.8,
    marketCapUsdBillions: 71.6,
    dayChangePct: -0.34,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 1, 1, 1, 0, 0]),
    thesisStatus: 'intact',
    capitalAllocationScore: 'moderate',
    bullCaseSummary: 'Trading at 0.58x book value with a 7.45% dividend yield; AXA IM acquisition builds a €1.5T European asset management pillar.',
    bearCaseAndTrapRisks: [
      'French sovereign spread widening and ECB rate cuts compress domestic retail net interest margins.',
    ],
    keyCatalystsNext12m: ['AXA IM integration synergy update', '60% payout ratio confirmation'],
    missingContextFlags: ['GICS Financials (40): EV/CFO excluded by MSCI Enhanced Value methodology'],
    listings: [
      { id: 'lst-bnp-xpar', mic: 'XPAR', exchangeName: 'Euronext Paris', localTicker: 'BNP', currency: 'EUR', ianaTimezone: 'Europe/Paris', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 60.18, dayChangePct: -0.34 },
    ],
    etfWeights: { EFV: 1.42, DFIV: 1.62, IWVL: 0.74 },
  },
  {
    id: 'sec-san',
    shareClassFigi: 'BBG001S5VP99',
    isin: 'FR0000120578',
    name: 'Sanofi SA',
    countryCode: 'FR',
    gicsSector: 'Health Care',
    gicsIndustry: 'Pharmaceuticals',
    fwdPe: 11.9,
    pbRatio: 1.62,
    evToCfo: 10.4,
    fcfYieldPct: 7.4,
    dividendYieldPct: 4.05,
    buybackYieldPct: 1.5,
    marketCapUsdBillions: 124.7,
    dayChangePct: 0.48,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Opella consumer health spin-off unlocks pure-play biopharma multiple while Dupixent COPD label expansion extends growth runway.',
    bearCaseAndTrapRisks: [
      'Single-product concentration in Dupixent (~35% of sales) creates post-2031 LOE overhang.',
    ],
    keyCatalystsNext12m: ['Opella controlling-stake sale proceeds deployment', 'Phase 3 immunology readouts'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-san-xpar', mic: 'XPAR', exchangeName: 'Euronext Paris', localTicker: 'SAN', currency: 'EUR', ianaTimezone: 'Europe/Paris', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 93.42, dayChangePct: 0.48 },
    ],
    etfWeights: { IWVL: 1.29, XDEV: 1.26, EFV: 1.96, DFIV: 1.18 },
  },
  {
    id: 'sec-bas',
    shareClassFigi: 'BBG001S5P5D0',
    isin: 'DE000BASF111',
    name: 'BASF SE',
    countryCode: 'DE',
    gicsSector: 'Materials',
    gicsIndustry: 'Diversified Chemicals',
    fwdPe: 12.6,
    pbRatio: 1.05,
    evToCfo: 9.8,
    fcfYieldPct: 3.2,
    dividendYieldPct: 5.15,
    buybackYieldPct: 0.0,
    marketCapUsdBillions: 41.8,
    dayChangePct: -0.95,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 0, 0, 1, 0, 0]),
    thesisStatus: 'value_trap_risk',
    capitalAllocationScore: 'weak',
    bullCaseSummary: 'Portfolio restructuring (Coatings divestment, Agricultural Solutions IPO prep) could surface sum-of-the-parts value.',
    bearCaseAndTrapRisks: [
      'Structurally elevated German energy costs and heavy Zhanjiang China Verbund capex weigh on FCF coverage of dividend.',
      'Dividend cut from €3.40 to €2.25 highlights balance-sheet strain.',
    ],
    keyCatalystsNext12m: ['Agricultural Solutions carve-out timeline', 'Zhanjiang site startup & capex step-down'],
    missingContextFlags: ['Exact 2027 European Verbund restructuring cost run-rate not yet finalized'],
    listings: [
      { id: 'lst-bas-xetr', mic: 'XETR', exchangeName: 'XETRA', localTicker: 'BAS', currency: 'EUR', ianaTimezone: 'Europe/Berlin', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 44.12, dayChangePct: -0.95 },
    ],
    etfWeights: { DFIV: 1.21, EFV: 0.86, IWVL: 0.54, AVDV: 0.48 },
  },
  {
    id: 'sec-alv',
    shareClassFigi: 'BBG001S5NLY2',
    isin: 'DE0008404005',
    name: 'Allianz SE',
    countryCode: 'DE',
    gicsSector: 'Financials',
    gicsIndustry: 'Multi-line Insurance',
    fwdPe: 11.1,
    pbRatio: 1.92,
    evToCfo: 0.0,
    fcfYieldPct: 7.9,
    dividendYieldPct: 4.72,
    buybackYieldPct: 1.85,
    marketCapUsdBillions: 123.5,
    dayChangePct: 0.61,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Solvency II ratio >205%, disciplined P&C combined ratio (~93%), and PIMCO net inflows back a 6.6% total capital return yield.',
    bearCaseAndTrapRisks: [
      'Natural catastrophe claims inflation in Central Europe.',
    ],
    keyCatalystsNext12m: ['Annual €1.5B+ share buyback renewal', 'PIMCO third-party net inflow momentum'],
    missingContextFlags: ['GICS Financials (40): EV/CFO excluded by MSCI Enhanced Value methodology'],
    listings: [
      { id: 'lst-alv-xetr', mic: 'XETR', exchangeName: 'XETRA', localTicker: 'ALV', currency: 'EUR', ianaTimezone: 'Europe/Berlin', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 298.4, dayChangePct: 0.61 },
    ],
    etfWeights: { EFV: 2.35, DFIV: 1.82, IWVL: 1.05, XDEV: 1.02 },
  },
  {
    id: 'sec-mbg',
    shareClassFigi: 'BBG001S5Q822',
    isin: 'DE0007100000',
    name: 'Mercedes-Benz Group AG',
    countryCode: 'DE',
    gicsSector: 'Consumer Discretionary',
    gicsIndustry: 'Automobiles',
    fwdPe: 6.1,
    pbRatio: 0.62,
    evToCfo: 4.1,
    fcfYieldPct: 11.5,
    dividendYieldPct: 7.8,
    buybackYieldPct: 3.4,
    marketCapUsdBillions: 57.4,
    dayChangePct: -0.78,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 1, 0, 1, 0, 0]),
    thesisStatus: 'watch_caution',
    capitalAllocationScore: 'moderate',
    bullCaseSummary: 'Industrial net liquidity (~€29B) cushions >50% of market cap while supporting high dividend + buyback returns.',
    bearCaseAndTrapRisks: [
      'China top-end luxury volume contraction and EU CO2 fleet compliance penalties in 2026–2027.',
    ],
    keyCatalystsNext12m: ['MMA platform CLA launch', 'China dealer inventory stabilization'],
    missingContextFlags: ['2026 EU CO2 pooling cost estimate not disclosed in latest quarterly release'],
    listings: [
      { id: 'lst-mbg-xetr', mic: 'XETR', exchangeName: 'XETRA', localTicker: 'MBG', currency: 'EUR', ianaTimezone: 'Europe/Berlin', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 54.62, dayChangePct: -0.78 },
    ],
    etfWeights: { DFIV: 1.08, EFV: 0.92, IWVL: 0.68, AVDV: 0.55 },
  },
  {
    id: 'sec-novn',
    shareClassFigi: 'BBG001S5TQX7',
    isin: 'CH0012005267',
    name: 'Novartis AG',
    countryCode: 'CH',
    gicsSector: 'Health Care',
    gicsIndustry: 'Pharmaceuticals',
    fwdPe: 13.5,
    pbRatio: 4.2,
    evToCfo: 12.1,
    fcfYieldPct: 7.8,
    dividendYieldPct: 3.55,
    buybackYieldPct: 3.9,
    marketCapUsdBillions: 214.6,
    dayChangePct: 0.34,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 1, 1]),
    thesisStatus: 'strengthening',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Perfect 9/9 Piotroski F-Score post-Sandoz spin-off; core operating margin approaching 40% with $15B buyback authorization.',
    bearCaseAndTrapRisks: [
      'Entresto US patent expiry creates a 2026–2027 revenue bridge test.',
    ],
    keyCatalystsNext12m: ['Kisqali adjuvant breast cancer uptake', 'Pluvicto earlier-line expansion'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-novn-xswx', mic: 'XSWX', exchangeName: 'SIX Swiss', localTicker: 'NOVN', currency: 'CHF', ianaTimezone: 'Europe/Zurich', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 94.85, dayChangePct: 0.34 },
    ],
    etfWeights: { EFV: 3.45, IWVL: 1.52, XDEV: 1.49 },
  },
  {
    id: 'sec-zurn',
    shareClassFigi: 'BBG001S5X9M8',
    isin: 'CH0011075394',
    name: 'Zurich Insurance Group AG',
    countryCode: 'CH',
    gicsSector: 'Financials',
    gicsIndustry: 'Multi-line Insurance',
    fwdPe: 13.9,
    pbRatio: 3.15,
    evToCfo: 0.0,
    fcfYieldPct: 6.7,
    dividendYieldPct: 5.05,
    buybackYieldPct: 1.1,
    marketCapUsdBillions: 85.4,
    dayChangePct: 0.42,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 0, 1]),
    thesisStatus: 'intact',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Farmers Exchanges fee-based earnings provide capital-light cash remittance supporting a 5.0%+ Swiss franc dividend.',
    bearCaseAndTrapRisks: [
      'Commercial P&C rate softening in North America.',
    ],
    keyCatalystsNext12m: ['2025–2027 Investor Day ROE >23% execution'],
    missingContextFlags: ['GICS Financials (40): EV/CFO excluded by MSCI Enhanced Value methodology'],
    listings: [
      { id: 'lst-zurn-xswx', mic: 'XSWX', exchangeName: 'SIX Swiss', localTicker: 'ZURN', currency: 'CHF', ianaTimezone: 'Europe/Zurich', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 521.4, dayChangePct: 0.42 },
    ],
    etfWeights: { EFV: 1.58, DFIV: 1.14, IWVL: 0.72 },
  },
  {
    id: 'sec-ry',
    shareClassFigi: 'BBG001S5V5J4',
    isin: 'CA7800871021',
    name: 'Royal Bank of Canada',
    countryCode: 'CA',
    gicsSector: 'Financials',
    gicsIndustry: 'Diversified Banks',
    fwdPe: 12.8,
    pbRatio: 1.98,
    evToCfo: 0.0,
    fcfYieldPct: 6.4,
    dividendYieldPct: 3.42,
    buybackYieldPct: 1.4,
    marketCapUsdBillions: 175.8,
    dayChangePct: 0.65,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 0, 1, 1]),
    thesisStatus: 'intact',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'HSBC Canada acquisition strengthens domestic deposit scale and delivers C$740M annualized cost synergies.',
    bearCaseAndTrapRisks: [
      'Canadian residential mortgage renewals in 2026 may elevate credit loss provisions.',
    ],
    keyCatalystsNext12m: ['HSBC Canada synergy realization', 'Resumption of normal course issuer bid (NCIB)'],
    missingContextFlags: ['GICS Financials (40): EV/CFO excluded by MSCI Enhanced Value methodology'],
    listings: [
      { id: 'lst-ry-xtse', mic: 'XTSE', exchangeName: 'Toronto SE', localTicker: 'RY', currency: 'CAD', ianaTimezone: 'America/Toronto', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 174.25, dayChangePct: 0.65 },
    ],
    etfWeights: { DFIV: 1.76, IWVL: 0.94, XDEV: 0.91 },
  },
  {
    id: 'sec-td',
    shareClassFigi: 'BBG001S5W2L0',
    isin: 'CA8911605092',
    name: 'Toronto-Dominion Bank',
    countryCode: 'CA',
    gicsSector: 'Financials',
    gicsIndustry: 'Diversified Banks',
    fwdPe: 9.8,
    pbRatio: 1.24,
    evToCfo: 0.0,
    fcfYieldPct: 7.6,
    dividendYieldPct: 5.18,
    buybackYieldPct: 1.2,
    marketCapUsdBillions: 98.4,
    dayChangePct: -0.28,
    piotroskiSignals: makeSignals([1, 1, 0, 1, 1, 1, 1, 0, 0]),
    thesisStatus: 'watch_caution',
    capitalAllocationScore: 'moderate',
    bullCaseSummary: 'Historically cheap 9.8x P/E and 5.2% dividend yield as US AML remediation overhang transitions into execution.',
    bearCaseAndTrapRisks: [
      'US retail asset cap restricts balance-sheet growth in the United States until regulators lift consent order.',
    ],
    keyCatalystsNext12m: ['US AML remediation milestones', 'Capital redeployment into Canadian & wealth segments'],
    missingContextFlags: ['Exact timeline for US OCC asset cap removal remains unscheduled'],
    listings: [
      { id: 'lst-td-xtse', mic: 'XTSE', exchangeName: 'Toronto SE', localTicker: 'TD', currency: 'CAD', ianaTimezone: 'America/Toronto', isPrimary: true, delayType: 'DELAYED_15M', lastPrice: 78.6, dayChangePct: -0.28 },
    ],
    etfWeights: { DFIV: 1.28, IWVL: 0.64 },
  },
  {
    id: 'sec-bhp',
    shareClassFigi: 'BBG001S5P8L2',
    isin: 'AU000000BHP4',
    name: 'BHP Group Limited',
    countryCode: 'AU',
    gicsSector: 'Materials',
    gicsIndustry: 'Diversified Metals & Mining',
    fwdPe: 11.5,
    pbRatio: 2.68,
    evToCfo: 6.9,
    fcfYieldPct: 6.8,
    dividendYieldPct: 5.25,
    buybackYieldPct: 0.0,
    marketCapUsdBillions: 136.4,
    dayChangePct: 1.22,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 1, 0]),
    thesisStatus: 'intact',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Tier-1 Pilbara iron ore cost curve + expanding Escondida/South Australia copper footprint supports a >50% payout policy.',
    bearCaseAndTrapRisks: [
      'Chinese steel production softness and Jansen potash capex peak in FY26–FY27.',
    ],
    keyCatalystsNext12m: ['Copper production >2Mt run-rate', 'Jansen Stage 1 potash first output'],
    missingContextFlags: [],
    listings: [
      { id: 'lst-bhp-xasx', mic: 'XASX', exchangeName: 'ASX', localTicker: 'BHP', currency: 'AUD', ianaTimezone: 'Australia/Sydney', isPrimary: true, delayType: 'EOD', lastPrice: 41.28, dayChangePct: 1.22 },
      { id: 'lst-bhp-xnys', mic: 'XNYS', exchangeName: 'NYSE (ADR)', localTicker: 'BHP', currency: 'USD', ianaTimezone: 'America/New_York', isPrimary: false, delayType: 'REALTIME_CBOE', lastPrice: 53.78, dayChangePct: 1.19 },
    ],
    etfWeights: { EFV: 2.15, DFIV: 1.65, IWVL: 0.91, XDEV: 0.89 },
  },
  {
    id: 'sec-cba',
    shareClassFigi: 'BBG001S5PXH1',
    isin: 'AU000000CBA7',
    name: 'Commonwealth Bank of Australia',
    countryCode: 'AU',
    gicsSector: 'Financials',
    gicsIndustry: 'Diversified Banks',
    fwdPe: 19.4,
    pbRatio: 2.95,
    evToCfo: 0.0,
    fcfYieldPct: 4.5,
    dividendYieldPct: 3.38,
    buybackYieldPct: 0.8,
    marketCapUsdBillions: 158.2,
    dayChangePct: 0.25,
    piotroskiSignals: makeSignals([1, 1, 1, 1, 1, 1, 1, 0, 0]),
    thesisStatus: 'watch_caution',
    capitalAllocationScore: 'strong',
    bullCaseSummary: 'Best-in-class Australian retail deposit franchise and digital engagement sustain premium ROE (~13.8%).',
    bearCaseAndTrapRisks: [
      'Elevated valuation (19.4x Fwd P/E, 2.95x P/B) leaves thin margin of safety relative to global bank value peers.',
    ],
    keyCatalystsNext12m: ['RBA rate trajectory & NIM defense'],
    missingContextFlags: ['GICS Financials (40): EV/CFO excluded by MSCI Enhanced Value methodology'],
    listings: [
      { id: 'lst-cba-xasx', mic: 'XASX', exchangeName: 'ASX', localTicker: 'CBA', currency: 'AUD', ianaTimezone: 'Australia/Sydney', isPrimary: true, delayType: 'EOD', lastPrice: 145.6, dayChangePct: 0.25 },
    ],
    etfWeights: { EFV: 1.82, IWVL: 0.58 },
  },
];

function deriveValueStyleTags(etfWeights: Record<string, number>): ValueStyleTag[] {
  const tickers = Object.keys(etfWeights);
  const tags = new Set<ValueStyleTag>();
  if (tickers.some((t) => t === 'IWVL' || t === 'XDEV' || t === 'VLUE')) {
    tags.add('sector_relative_value');
  }
  if (tickers.some((t) => t === 'DFIV' || t === 'EFV')) {
    tags.add('deep_absolute_value');
  }
  if (tickers.includes('AVDV')) {
    tags.add('small_cap_value');
  }
  if (tickers.includes('VTV')) {
    tags.add('cap_weighted_value');
  }
  if (tickers.length >= 3) {
    tags.add('consensus_global_value');
  }
  return Array.from(tags);
}

// Validate every seeded security against the strict 23-country + 24-MIC allowlist at module load.
for (const eq of RAW_EQUITIES) {
  for (const lst of eq.listings) {
    const check = validateDevelopedEquity({
      symbol: lst.localTicker,
      countryCode: eq.countryCode,
      mic: lst.mic,
      assetClass: 'EQUITY',
    });
    if (!check.allowed) {
      throw new Error(
        `Seed integrity error: ${eq.name} (${eq.countryCode}/${lst.mic}) failed allowlist: ${check.reasons.join(', ')}`,
      );
    }
  }
}

export const SEED_SECURITIES: Security[] = RAW_EQUITIES.map((eq) => {
  const fScore = Object.values(eq.piotroskiSignals).filter(Boolean).length;
  return {
    id: eq.id,
    shareClassFigi: eq.shareClassFigi,
    isin: eq.isin,
    name: eq.name,
    countryCode: eq.countryCode,
    region: getRegionForCountry(eq.countryCode),
    gicsSector: eq.gicsSector,
    gicsIndustry: eq.gicsIndustry,
    etfOverlapCount: Object.keys(eq.etfWeights).length,
    valueStyleTags: deriveValueStyleTags(eq.etfWeights),
    piotroskiFScore: fScore,
    piotroskiSignals: eq.piotroskiSignals,
    fwdPe: eq.fwdPe,
    pbRatio: eq.pbRatio,
    evToCfo: eq.evToCfo,
    fcfYieldPct: eq.fcfYieldPct,
    dividendYieldPct: eq.dividendYieldPct,
    buybackYieldPct: eq.buybackYieldPct,
    shareholderYieldPct: Number((eq.dividendYieldPct + eq.buybackYieldPct).toFixed(2)),
    marketCapUsdBillions: eq.marketCapUsdBillions,
    dayChangePct: eq.dayChangePct,
    updatedAt: SEED_GENERATED_AT,
  };
});

export const SEED_LISTINGS: ExchangeListing[] = RAW_EQUITIES.flatMap((eq) =>
  eq.listings.map((l) => ({
    ...l,
    securityId: eq.id,
  })),
);

export const SEED_HOLDINGS: EtfHoldingSnapshot[] = RAW_EQUITIES.flatMap((eq) =>
  Object.entries(eq.etfWeights).map(([etfTicker, weightPct]) => {
    const etf = SEED_ANCHOR_ETFS.find((e) => e.ticker === etfTicker);
    const aumMillions = (etf?.aumBillionsUsd ?? 10) * 1000;
    const marketValueUsdMillions = Number(((aumMillions * weightPct) / 100).toFixed(2));
    return {
      id: `hold-${etfTicker.toLowerCase()}-${eq.id}`,
      etfTicker,
      securityId: eq.id,
      asOfDate: SEED_AS_OF_DATE,
      weightPct,
      marketValueUsdMillions,
      sharesHeld: Math.round(marketValueUsdMillions * 12500),
    };
  }),
);

export const SEED_REBALANCING_DIFFS: RebalancingDiff[] = [
  {
    id: 'rebal-1',
    etfTicker: 'IWVL',
    securityId: 'sec-mu',
    securityName: 'Micron Technology Inc.',
    shareClassFigi: 'BBG001S5T7X2',
    primaryTicker: 'MU',
    detectedDate: '2026-11-30',
    changeType: 'WEIGHT_INCREASE',
    previousWeightPct: 11.42,
    newWeightPct: 13.56,
    weightDeltaPct: 2.14,
    eventCycle: 'Nov 2026 MSCI Semi-Annual Review',
  },
  {
    id: 'rebal-2',
    etfTicker: 'VLUE',
    securityId: 'sec-gm',
    securityName: 'General Motors Company',
    shareClassFigi: 'BBG001S9B9K1',
    primaryTicker: 'GM',
    detectedDate: '2026-11-30',
    changeType: 'WEIGHT_INCREASE',
    previousWeightPct: 1.48,
    newWeightPct: 2.15,
    weightDeltaPct: 0.67,
    eventCycle: 'Nov 2026 MSCI Semi-Annual Review',
  },
  {
    id: 'rebal-3',
    etfTicker: 'DFIV',
    securityId: 'sec-shel',
    securityName: 'Shell plc',
    shareClassFigi: 'BBG001S5V8V9',
    primaryTicker: 'SHEL',
    detectedDate: '2026-11-28',
    changeType: 'WEIGHT_INCREASE',
    previousWeightPct: 3.22,
    newWeightPct: 3.84,
    weightDeltaPct: 0.62,
    eventCycle: 'Nov 2026 Active Deep Value Tilt',
  },
  {
    id: 'rebal-4',
    etfTicker: 'IWVL',
    securityId: 'sec-7203',
    securityName: 'Toyota Motor Corporation',
    shareClassFigi: 'BBG001S5K8S5',
    primaryTicker: '7203',
    detectedDate: '2026-11-30',
    changeType: 'ADDED',
    previousWeightPct: 0.0,
    newWeightPct: 1.78,
    weightDeltaPct: 1.78,
    eventCycle: 'Nov 2026 MSCI Semi-Annual Review',
  },
  {
    id: 'rebal-5',
    etfTicker: 'EFV',
    securityId: 'sec-bas',
    securityName: 'BASF SE',
    shareClassFigi: 'BBG001S5P5D0',
    primaryTicker: 'BAS',
    detectedDate: '2026-11-30',
    changeType: 'WEIGHT_DECREASE',
    previousWeightPct: 1.54,
    newWeightPct: 0.86,
    weightDeltaPct: -0.68,
    eventCycle: 'Nov 2026 MSCI Semi-Annual Review',
  },
  {
    id: 'rebal-6',
    etfTicker: 'DFIV',
    securityId: 'sec-8306',
    securityName: 'Mitsubishi UFJ Financial Group',
    shareClassFigi: 'BBG001S5N6F8',
    primaryTicker: '8306',
    detectedDate: '2026-11-25',
    changeType: 'ADDED',
    previousWeightPct: 0.0,
    newWeightPct: 1.54,
    weightDeltaPct: 1.54,
    eventCycle: 'Nov 2026 Japan Value Reweight',
  },
];

export const SEED_VALUE_TRAP_REPORTS: ValueTrapReport[] = RAW_EQUITIES.map((eq) => {
  const primaryTicker = eq.listings[0].localTicker;
  const sourceUrls = [
    `https://www.sec.gov/edgar/search/#/q=${encodeURIComponent(eq.name)}`,
    `https://www.ishares.com/us/products/251616/`,
  ];
  return {
    id: `vtr-${eq.id}`,
    securityId: eq.id,
    thesisStatus: eq.thesisStatus,
    bullCaseSummary: eq.bullCaseSummary,
    bearCaseAndTrapRisks: eq.bearCaseAndTrapRisks,
    capitalAllocationScore: eq.capitalAllocationScore,
    keyCatalystsNext12m: eq.keyCatalystsNext12m,
    missingContextFlags: eq.missingContextFlags,
    citations: [
      {
        label: `${primaryTicker} Latest Regulatory Filing & Financial Ratios`,
        sourceUrl: sourceUrls[0],
        asOfDate: SEED_AS_OF_DATE,
      },
      {
        label: 'Public ETF Holdings Aggregated Snapshot',
        sourceUrl: sourceUrls[1],
        asOfDate: SEED_AS_OF_DATE,
      },
    ],
    aiProvenance: buildAiProvenance('gemini-4-hydrogen', sourceUrls, SEED_GENERATED_AT),
    generatedAt: SEED_GENERATED_AT,
  };
});

export const SEED_NEWS_CLUSTERS: NewsEventCluster[] = [
  {
    id: 'news-shel-buyback',
    primarySecurityId: 'sec-shel',
    primaryTicker: 'SHEL',
    securityName: 'Shell plc',
    shareClassFigi: 'BBG001S5V8V9',
    countryCode: 'GB',
    englishHeadline: 'Shell Launches New $3.5B Quarterly Share Buyback After LNG Trading Beat',
    catalystType: 'buyback',
    sentimentScore: 0.82,
    fundamentalImpact: 'positive',
    valueFactorAffected: 'shareholder_yield',
    aiSummaryBullets: [
      'Quarterly buyback pace maintained at $3.5B (~6.5% annualized buyback yield), reinforcing capital discipline.',
      'Integrated Gas cash flow offsets softer European refining margins, sustaining ~12% FCF yield.',
      'Retains top-3 Consensus Global Value weight across IWVL, XDEV, EFV, and DFIV.',
    ],
    aiProvenance: buildAiProvenance(
      'gemini-3.5-flash-lite',
      ['https://www.londonstockexchange.com/news-article/SHEL/buyback-programme'],
      '2026-12-05T08:15:00.000Z',
    ),
    firstSeenAt: '2026-12-05T07:30:00.000Z',
    lastUpdatedAt: '2026-12-05T08:15:00.000Z',
    sources: [
      {
        id: 'src-shel-1',
        clusterId: 'news-shel-buyback',
        ...enforceEuDsmSnippet({
          title: 'Shell plc announces $3.5 billion share buyback commencement',
          shortSnippet: 'Shell plc has commenced a $3.5 billion share buyback programme across London and Amsterdam venues following Q3 free cash flow generation.',
          canonicalUrl: 'https://www.londonstockexchange.com/news-article/SHEL/buyback-programme',
          sourceDomain: 'londonstockexchange.com',
          language: 'en',
          publishedAt: '2026-12-05T07:30:00.000Z',
        }),
      },
    ],
  },
  {
    id: 'news-7203-edinet',
    primarySecurityId: 'sec-7203',
    primaryTicker: '7203',
    securityName: 'Toyota Motor Corporation',
    shareClassFigi: 'BBG001S5K8S5',
    countryCode: 'JP',
    englishHeadline: 'Toyota Reports ¥198B Monthly Treasury Share Repurchase & Cross-Shareholding Reduction',
    catalystType: 'governance_reform',
    sentimentScore: 0.76,
    fundamentalImpact: 'positive',
    valueFactorAffected: 'book_value_pb',
    aiSummaryBullets: [
      'Japan FSA EDINET Form 220 confirms accelerated monthly share repurchases under the ¥1.2T authorization.',
      'Ongoing unwinding of strategic cross-shareholdings directly supports TSE P/B > 1.0x capital efficiency targets.',
      'Hybrid vehicle margin resilience anchors 8.9x forward P/E valuation across IWVL and DFIV.',
    ],
    aiProvenance: buildAiProvenance(
      'gemini-3.5-flash-lite',
      ['https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?7203'],
      '2026-12-05T06:40:00.000Z',
    ),
    firstSeenAt: '2026-12-05T06:00:00.000Z',
    lastUpdatedAt: '2026-12-05T06:40:00.000Z',
    sources: [
      {
        id: 'src-7203-1',
        clusterId: 'news-7203-edinet',
        ...enforceEuDsmSnippet({
          title: 'トヨタ自動車、自己株券買付状況報告書を提出（月間1,980億円取得）',
          shortSnippet: 'トヨタ自動車はEDINETを通じ11月度の自己株式取得実績を公表。政策保有株縮減と合わせた株主還元強化を継続。',
          canonicalUrl: 'https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?7203',
          sourceDomain: 'edinet-fsa.go.jp',
          language: 'ja',
          publishedAt: '2026-12-05T06:00:00.000Z',
        }),
      },
    ],
  },
  {
    id: 'news-mu-hbm',
    primarySecurityId: 'sec-mu',
    primaryTicker: 'MU',
    securityName: 'Micron Technology Inc.',
    shareClassFigi: 'BBG001S5T7X2',
    countryCode: 'US',
    englishHeadline: 'Micron HBM4 Supply Agreements Lock In FY2027 Wafer Capacity Above Consensus Margin',
    catalystType: 'earnings_guidance',
    sentimentScore: 0.85,
    fundamentalImpact: 'positive',
    valueFactorAffected: 'earnings_pe',
    aiSummaryBullets: [
      'Long-term HBM4 volume commitments improve earnings visibility, compressing forward P/E to 11.4x.',
      'Reinforces sector-relative IT weight leadership in MSCI Enhanced Value ETFs (IWVL 13.6%, VLUE 15.9%).',
      'F-Score stands at 8/9 as gross margin and cash conversion continue sequential improvement.',
    ],
    aiProvenance: buildAiProvenance(
      'gemini-3.5-flash-lite',
      ['https://www.sec.gov/edgar/browse/?CIK=0000723125'],
      '2026-12-05T14:20:00.000Z',
    ),
    firstSeenAt: '2026-12-05T13:50:00.000Z',
    lastUpdatedAt: '2026-12-05T14:20:00.000Z',
    sources: [
      {
        id: 'src-mu-1',
        clusterId: 'news-mu-hbm',
        ...enforceEuDsmSnippet({
          title: 'Micron updates FY2027 HBM capacity allocation in Form 8-K investor presentation',
          shortSnippet: 'Micron Technology detailed expanded high-bandwidth memory production milestones and updated capital expenditure discipline.',
          canonicalUrl: 'https://www.sec.gov/edgar/browse/?CIK=0000723125',
          sourceDomain: 'sec.gov',
          language: 'en',
          publishedAt: '2026-12-05T13:50:00.000Z',
        }),
      },
    ],
  },
  {
    id: 'news-gm-insider',
    primarySecurityId: 'sec-gm',
    primaryTicker: 'GM',
    securityName: 'General Motors Company',
    shareClassFigi: 'BBG001S9B9K1',
    countryCode: 'US',
    englishHeadline: 'SEC Form 4 Cluster Alert: 4 Senior GM Executives Execute Open-Market Purchases',
    catalystType: 'insider_cluster',
    sentimentScore: 0.74,
    fundamentalImpact: 'positive',
    valueFactorAffected: 'cashflow_ev_cfo',
    aiSummaryBullets: [
      'Four distinct officers purchased shares on the open market within 18 days — triggering Value Prism cluster signal.',
      'Follows aggressive share retirement (>11% buyback yield) at 5.4x forward earnings and 4.3x EV/CFO.',
      'Signals internal confidence in North American ICE truck cash generation despite tariff headlines.',
    ],
    aiProvenance: buildAiProvenance(
      'gemini-3.5-flash-lite',
      ['https://www.sec.gov/edgar/browse/?CIK=0001467858'],
      '2026-12-04T21:10:00.000Z',
    ),
    firstSeenAt: '2026-12-04T20:45:00.000Z',
    lastUpdatedAt: '2026-12-04T21:10:00.000Z',
    sources: [
      {
        id: 'src-gm-1',
        clusterId: 'news-gm-insider',
        ...enforceEuDsmSnippet({
          title: 'General Motors Form 4 filings show coordinated executive open-market buying',
          shortSnippet: 'Four General Motors executives reported open-market common stock acquisitions in SEC Form 4 filings over the past three weeks.',
          canonicalUrl: 'https://www.sec.gov/edgar/browse/?CIK=0001467858',
          sourceDomain: 'sec.gov',
          language: 'en',
          publishedAt: '2026-12-04T20:45:00.000Z',
        }),
      },
    ],
  },
  {
    id: 'news-san-spinoff',
    primarySecurityId: 'sec-san',
    primaryTicker: 'SAN',
    securityName: 'Sanofi SA',
    shareClassFigi: 'BBG001S5VP99',
    countryCode: 'FR',
    englishHeadline: 'Sanofi Advances Opella Consumer Health Carve-Out, Targeting Pure-Play Biopharma Re-Rating',
    catalystType: 'mna_spinoff',
    sentimentScore: 0.68,
    fundamentalImpact: 'positive',
    valueFactorAffected: 'valuation_rerating' as unknown as 'earnings_pe',
    aiSummaryBullets: [
      'Binding Opella divestment terms bring significant cash proceeds earmarked for R&D and share repurchases.',
      'Streamlined immunology & vaccine profile narrows valuation discount (11.9x Fwd P/E) vs European pharma peers.',
      'Piotroski F-Score remains strong at 8/9 with improving gross margins.',
    ],
    aiProvenance: buildAiProvenance(
      'gemini-3.5-flash-lite',
      ['https://www.euronext.com/en/products/equities/FR0000120578-XPAR'],
      '2026-12-04T15:00:00.000Z',
    ),
    firstSeenAt: '2026-12-04T14:10:00.000Z',
    lastUpdatedAt: '2026-12-04T15:00:00.000Z',
    sources: [
      {
        id: 'src-san-1',
        clusterId: 'news-san-spinoff',
        ...enforceEuDsmSnippet({
          title: 'Sanofi finalise la cession de contrôle d’Opella pour recentrer son portefeuille biopharma',
          shortSnippet: 'Sanofi confirme l’avancement de la cession d’Opella et réaffirme ses priorités d’allocation du capital.',
          canonicalUrl: 'https://www.euronext.com/en/products/equities/FR0000120578-XPAR',
          sourceDomain: 'euronext.com',
          language: 'fr',
          publishedAt: '2026-12-04T14:10:00.000Z',
        }),
      },
    ],
  },
  {
    id: 'news-bas-caution',
    primarySecurityId: 'sec-bas',
    primaryTicker: 'BAS',
    securityName: 'BASF SE',
    shareClassFigi: 'BBG001S5P5D0',
    countryCode: 'DE',
    englishHeadline: 'BASF Flags Higher European Restructuring Charges Amid Weak Industrial Demand',
    catalystType: 'dividend',
    sentimentScore: -0.58,
    fundamentalImpact: 'negative',
    valueFactorAffected: 'balance_sheet',
    aiSummaryBullets: [
      'Ludwigshafen cost-reduction charges and elevated China capex constrain near-term free cash flow coverage (3.2% FCF yield vs 5.15% dividend).',
      'Piotroski F-Score drops to 4/9 — flagged as Value Trap Risk until capex normalizes.',
      'EFV trimmed BASF weight by 68 bps in the November semi-annual review.',
    ],
    aiProvenance: buildAiProvenance(
      'gemini-3.5-flash-lite',
      ['https://www.boerse-frankfurt.de/equity/basf-se'],
      '2026-12-04T10:30:00.000Z',
    ),
    firstSeenAt: '2026-12-04T09:45:00.000Z',
    lastUpdatedAt: '2026-12-04T10:30:00.000Z',
    sources: [
      {
        id: 'src-bas-1',
        clusterId: 'news-bas-caution',
        ...enforceEuDsmSnippet({
          title: 'BASF präzisiert Restrukturierungskosten am Standort Ludwigshafen',
          shortSnippet: 'BASF erwartet zusätzliche Einmalbelastungen für den Umbau am Stammwerk und prüft weitere Portfoliomaßnahmen.',
          canonicalUrl: 'https://www.boerse-frankfurt.de/equity/basf-se',
          sourceDomain: 'boerse-frankfurt.de',
          language: 'de',
          publishedAt: '2026-12-04T09:45:00.000Z',
        }),
      },
    ],
  },
  {
    id: 'news-8306-activist',
    primarySecurityId: 'sec-8306',
    primaryTicker: '8306',
    securityName: 'Mitsubishi UFJ Financial Group',
    shareClassFigi: 'BBG001S5N6F8',
    countryCode: 'JP',
    englishHeadline: 'EDINET 5% Large Shareholding Filing Highlights Institutional Accumulation in MUFG',
    catalystType: 'activist_stake',
    sentimentScore: 0.69,
    fundamentalImpact: 'positive',
    valueFactorAffected: 'book_value_pb',
    aiSummaryBullets: [
      'EDINET Doc Code 350 reveals increased institutional stake above 5.2% threshold.',
      'Investors target accelerated ROE expansion as BOJ policy rates normalize above 0.5%.',
      'Newly added to DFIV top Japan financial value sleeve.',
    ],
    aiProvenance: buildAiProvenance(
      'gemini-3.5-flash-lite',
      ['https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?8306'],
      '2026-12-03T23:10:00.000Z',
    ),
    firstSeenAt: '2026-12-03T22:50:00.000Z',
    lastUpdatedAt: '2026-12-03T23:10:00.000Z',
    sources: [
      {
        id: 'src-8306-1',
        clusterId: 'news-8306-activist',
        ...enforceEuDsmSnippet({
          title: '三菱UFJフィナンシャル・グループに関する大量保有報告書（5%超）提出',
          shortSnippet: '機関投資家による三菱UFJ株式の保有比率が5.24%に上昇したことがEDINET大量保有報告書で判明。',
          canonicalUrl: 'https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?8306',
          sourceDomain: 'edinet-fsa.go.jp',
          language: 'ja',
          publishedAt: '2026-12-03T22:50:00.000Z',
        }),
      },
    ],
  },
  {
    id: 'news-tte-dividend',
    primarySecurityId: 'sec-tte',
    primaryTicker: 'TTE',
    securityName: 'TotalEnergies SE',
    shareClassFigi: 'BBG001S5W4K1',
    countryCode: 'FR',
    englishHeadline: 'TotalEnergies Raises Interim Dividend 6.8% & Reaffirms $8B Annual Buyback Run-Rate',
    catalystType: 'dividend',
    sentimentScore: 0.77,
    fundamentalImpact: 'positive',
    valueFactorAffected: 'shareholder_yield',
    aiSummaryBullets: [
      'Dividend increase paired with $2B/quarter repurchases lifts total shareholder yield to 10.5%.',
      'Balance-sheet gearing (~11%) remains strongest among European integrated energy majors.',
      'Core deep-value anchor in DFIV (2.19%) and EFV (2.28%).',
    ],
    aiProvenance: buildAiProvenance(
      'gemini-3.5-flash-lite',
      ['https://totalenergies.com/investors/publications-and-regulated-information'],
      '2026-12-03T12:15:00.000Z',
    ),
    firstSeenAt: '2026-12-03T11:30:00.000Z',
    lastUpdatedAt: '2026-12-03T12:15:00.000Z',
    sources: [
      {
        id: 'src-tte-1',
        clusterId: 'news-tte-dividend',
        ...enforceEuDsmSnippet({
          title: 'TotalEnergies announces 6.8% interim dividend increase and $2B Q4 buyback',
          shortSnippet: 'TotalEnergies SE board approved a higher interim dividend and maintained its $2 billion quarterly share buyback pace.',
          canonicalUrl: 'https://totalenergies.com/investors/publications-and-regulated-information',
          sourceDomain: 'totalenergies.com',
          language: 'en',
          publishedAt: '2026-12-03T11:30:00.000Z',
        }),
      },
    ],
  },
];

// Fix valueFactorAffected for news-san-spinoff to valid enum
SEED_NEWS_CLUSTERS[4].valueFactorAffected = 'earnings_pe';

export const SEED_FILINGS: RegulatoryFiling[] = [
  {
    id: 'fil-gm-form4',
    securityId: 'sec-gm',
    shareClassFigi: 'BBG001S9B9K1',
    primaryTicker: 'GM',
    securityName: 'General Motors Company',
    countryCode: 'US',
    regime: 'SEC_EDGAR',
    docCode: 'Form 4 (Cluster)',
    title: 'Insider Cluster Buying: 4 Executives Open-Market Purchases ($2.8M Total)',
    filedAt: '2026-12-04T20:30:00.000Z',
    sourceUrl: 'https://www.sec.gov/edgar/browse/?CIK=0001467858',
    catalystTag: 'insider_cluster',
    insiderClusterCount: 4,
    aiSummary: 'Four distinct GM executives acquired shares in open-market transactions over 18 days, meeting the >=3 executive 30-day cluster buying threshold.',
    aiProvenance: buildAiProvenance('gemini-4-hydrogen', ['https://www.sec.gov/edgar/browse/?CIK=0001467858'], SEED_GENERATED_AT),
  },
  {
    id: 'fil-7203-220',
    securityId: 'sec-7203',
    shareClassFigi: 'BBG001S5K8S5',
    primaryTicker: '7203',
    securityName: 'Toyota Motor Corporation',
    countryCode: 'JP',
    regime: 'JP_EDINET',
    docCode: '220',
    title: 'Monthly Share Buyback Status Report (自己株券買付状況報告書)',
    filedAt: '2026-12-05T05:55:00.000Z',
    sourceUrl: 'https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?7203',
    catalystTag: 'buyback',
    aiSummary: 'EDINET Code 220 confirms ¥198B November open-market buyback execution, tracking ahead of full-year ¥1.2T program.',
    aiProvenance: buildAiProvenance('gemini-3.5-flash-lite', ['https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?7203'], SEED_GENERATED_AT),
  },
  {
    id: 'fil-8306-350',
    securityId: 'sec-8306',
    shareClassFigi: 'BBG001S5N6F8',
    primaryTicker: '8306',
    securityName: 'Mitsubishi UFJ Financial Group',
    countryCode: 'JP',
    regime: 'JP_EDINET',
    docCode: '350',
    title: 'Large Shareholding Report >5% (大量保有報告書)',
    filedAt: '2026-12-03T22:40:00.000Z',
    sourceUrl: 'https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?8306',
    catalystTag: 'activist_stake',
    aiSummary: 'EDINET Code 350 discloses 5.24% institutional shareholding crossing the 5% statutory threshold.',
    aiProvenance: buildAiProvenance('gemini-3.5-flash-lite', ['https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?8306'], SEED_GENERATED_AT),
  },
  {
    id: 'fil-shel-rns',
    securityId: 'sec-shel',
    shareClassFigi: 'BBG001S5V8V9',
    primaryTicker: 'SHEL',
    securityName: 'Shell plc',
    countryCode: 'GB',
    regime: 'UK_RNS',
    docCode: 'RNS-POS',
    title: 'Transaction in Own Shares & $3.5B Buyback Commencement',
    filedAt: '2026-12-05T07:05:00.000Z',
    sourceUrl: 'https://www.londonstockexchange.com/news-article/SHEL/buyback-programme',
    catalystTag: 'buyback',
    aiSummary: 'LSE RNS regulatory notice confirms daily share cancellation and $3.5B buyback tranche execution.',
    aiProvenance: buildAiProvenance('gemini-3.5-flash-lite', ['https://www.londonstockexchange.com/news-article/SHEL/buyback-programme'], SEED_GENERATED_AT),
  },
  {
    id: 'fil-mu-8k',
    securityId: 'sec-mu',
    shareClassFigi: 'BBG001S5T7X2',
    primaryTicker: 'MU',
    securityName: 'Micron Technology Inc.',
    countryCode: 'US',
    regime: 'SEC_EDGAR',
    docCode: '8-K',
    title: 'Current Report: FY2027 HBM Supply & Capital Allocation Update',
    filedAt: '2026-12-05T13:30:00.000Z',
    sourceUrl: 'https://www.sec.gov/edgar/browse/?CIK=0000723125',
    catalystTag: 'earnings_guidance',
    aiSummary: 'Form 8-K details committed HBM4 wafer allocation and disciplined FY2027 capex-to-revenue guardrails.',
    aiProvenance: buildAiProvenance('gemini-4-hydrogen', ['https://www.sec.gov/edgar/browse/?CIK=0000723125'], SEED_GENERATED_AT),
  },
  {
    id: 'fil-tte-6k',
    securityId: 'sec-tte',
    shareClassFigi: 'BBG001S5W4K1',
    primaryTicker: 'TTE',
    securityName: 'TotalEnergies SE',
    countryCode: 'FR',
    regime: 'EU_ESAP',
    docCode: '6-K / ESAP-Bridge',
    title: 'Interim Dividend Resolution & Regulated Share Repurchase Disclosure',
    filedAt: '2026-12-03T11:20:00.000Z',
    sourceUrl: 'https://totalenergies.com/investors/publications-and-regulated-information',
    catalystTag: 'dividend',
    aiSummary: 'Bridged EU issuer disclosure (pre-July 2027 ESAP portal) confirming 6.8% dividend increase and $2B quarterly buyback.',
    aiProvenance: buildAiProvenance('gemini-3.5-flash-lite', ['https://totalenergies.com/investors/publications-and-regulated-information'], SEED_GENERATED_AT),
  },
  {
    id: 'fil-novn-20f',
    securityId: 'sec-novn',
    shareClassFigi: 'BBG001S5TQX7',
    primaryTicker: 'NOVN',
    securityName: 'Novartis AG',
    countryCode: 'CH',
    regime: 'SEC_EDGAR',
    docCode: '6-K',
    title: 'Quarterly Capital Return & Post-Sandoz Margin Progress Report',
    filedAt: '2026-12-02T06:30:00.000Z',
    sourceUrl: 'https://www.sec.gov/edgar/browse/?CIK=0001114448',
    catalystTag: 'buyback',
    aiSummary: 'Confirms $15B buyback progress and 9/9 Piotroski F-Score balance-sheet & operating margin expansion.',
    aiProvenance: buildAiProvenance('gemini-4-hydrogen', ['https://www.sec.gov/edgar/browse/?CIK=0001114448'], SEED_GENERATED_AT),
  },
  {
    id: 'fil-bp-rns',
    securityId: 'sec-bp',
    shareClassFigi: 'BBG001S5PHR2',
    primaryTicker: 'BP.',
    securityName: 'BP p.l.c.',
    countryCode: 'GB',
    regime: 'UK_RNS',
    docCode: 'RNS-TRD',
    title: 'Trading Statement: Refining Margin Headwinds & Net Debt Update',
    filedAt: '2026-12-01T07:00:00.000Z',
    sourceUrl: 'https://www.londonstockexchange.com/news-article/BP./trading-statement',
    catalystTag: 'earnings_guidance',
    aiSummary: 'RNS trading update flags softer refining realizations and higher net debt, reinforcing Value Trap caution.',
    aiProvenance: buildAiProvenance('gemini-4-hydrogen', ['https://www.londonstockexchange.com/news-article/BP./trading-statement'], SEED_GENERATED_AT),
  },
];

export const SEED_DAILY_BRIEFINGS: DailyBriefing[] = [
  {
    id: 'brief-global-rotation',
    scope: 'GLOBAL_ROTATION',
    title: 'Global Developed Value Rotation Brief — Tokyo → Europe → North America',
    summary:
      'Cross-regional developed value flows show clear divergence between Sector-Relative Enhanced Value (IWVL +0.84%, VLUE +1.12% led by Micron HBM4 momentum) and Deep Absolute Value (DFIV +0.91% supported by Shell buybacks and Japanese bank BOJ normalization). Value-trap screening remains critical in European cyclical chemicals and leveraged energy.',
    keyTakeaways: [
      'Consensus Global Value (overlap >= 3 ETFs) led by Shell (10.6% shareholder yield), Toyota (EDINET buyback + governance), and TotalEnergies.',
      'November MSCI Semi-Annual Review elevated IT weight in IWVL/VLUE while DFIV/EFV maintain >45% Financials + Energy deep-value tilt.',
      'High-signal filings: SEC Form 4 cluster buying at General Motors (4 executives) and EDINET 5% accumulation in MUFG.',
    ],
    sessionHighlights: [
      { region: 'Asia-Pacific', note: 'Tokyo TSE value rallied on MUFG (+1.94%) and Toyota (+1.38%) buyback disclosures; BHP (+1.22%) lifted ASX Materials.' },
      { region: 'Western Europe', note: 'LSE/Euronext energy majors (Shell +1.14%, TotalEnergies +0.76%) offset German cyclical drag (BASF -0.95%, Mercedes -0.78%).' },
      { region: 'North America', note: 'US Enhanced Value outperformed via Micron (+2.35%) and GM (+1.62%) insider cluster signal; JPM (+1.05%) led cap-weighted VTV.' },
    ],
    aiProvenance: buildAiProvenance(
      'gemini-4-hydrogen',
      [
        'https://www.ishares.com/uk/professionals/en/products/270048/ishares-msci-world-value-factor-ucits-etf',
        'https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?7203',
        'https://www.sec.gov/edgar/browse/?CIK=0001467858',
      ],
      SEED_GENERATED_AT,
    ),
    asOfDate: SEED_AS_OF_DATE,
  },
];

/**
 * Deterministic PRNG (Mulberry32) so 180-day OHLCV bars are 100% reproducible across runs and tests.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generate 180 weekday daily OHLCV bars ending on 2026-12-04 (UTC seconds, strictly ascending & unique).
 */
export function generateDeterministicBarsForListing(listing: ExchangeListing, count = 180): DailyBar[] {
  const rng = mulberry32(hashString(listing.id));
  const endDate = new Date('2026-12-04T00:00:00Z');
  const dates: number[] = [];
  const cursor = new Date(endDate);

  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(assertUtcSeconds(Math.floor(cursor.getTime() / 1000)));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  dates.reverse();

  // Walk backward/forward to land smoothly on listing.lastPrice
  const returns: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const drift = 0.00035;
    const shock = (rng() - 0.49) * 0.026;
    returns.push(drift + shock);
  }

  let cumulative = 1;
  for (const r of returns) cumulative *= 1 + r;
  let price = listing.lastPrice / cumulative;

  const bars: DailyBar[] = [];
  for (let i = 0; i < count; i += 1) {
    const open = price;
    const close = i === count - 1 ? listing.lastPrice : open * (1 + returns[i]);
    const spread = Math.max(open, close) * (0.004 + rng() * 0.012);
    const high = Math.max(open, close) + spread * rng();
    const low = Math.max(0.01, Math.min(open, close) - spread * rng());
    const baseVol = listing.currency === 'JPY' ? 14_000_000 : listing.currency === 'GBX' ? 8_500_000 : 5_200_000;
    const volume = Math.round(baseVol * (0.65 + rng() * 0.9));

    const decimals = listing.currency === 'JPY' ? 0 : 2;
    const round = (v: number) => Number(v.toFixed(decimals));

    bars.push({
      listingId: listing.id,
      timestampSec: dates[i],
      open: round(open),
      high: round(Math.max(high, open, close)),
      low: round(Math.min(low, open, close)),
      close: round(close),
      volume,
    });
    price = close;
  }

  return bars;
}

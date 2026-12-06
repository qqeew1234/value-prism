import { describe, expect, it, vi } from 'vitest';
import {
  ANCHOR_ETF_CSV_SOURCES,
  classifyValueStyleTags,
  detectRebalancingDiffs,
  parseAndFilterEtfHoldingsCsv,
} from '@/worker/services/universe/etfHoldingsIngestor';
import { resolveOpenFigiBatch } from '@/worker/services/universe/openFigiResolver';
import { buildFrankfurterEcbUrl, fetchEcbFxRates } from '@/worker/services/fx/frankfurter';
import { EodhdAdapter, MockMarketDataAdapter, TwelveDataAdapter } from '@/worker/services/market-data';
import { InMemoryCacheStore } from '@/worker/lib/cache';
import { fetchMarketauxNews } from '@/worker/services/news/marketauxAdapter';
import {
  detectForm4ClusterBuying,
  extractXbrlTimeSeriesByEndDate,
  fetchSecSubmissions,
  fetchUniverseSecFilings,
  SecRateLimiter,
} from '@/worker/services/filings/secEdgarAdapter';
import { filterEdinetValueFilings, mapEdinetSecCodeToXtksTicker } from '@/worker/services/filings/japanEdinetAdapter';
import { redactSecrets } from '@/worker/lib/logger';

describe('Universe, Market Data, FX, News & Official Filings Adapters', () => {
  it('filters ETF holdings CSV strictly by 23-country + 24-MIC allowlist and detects rebalancing diffs >50bps', () => {
    const prevCsv = [
      'ticker,name,isin,country_code,mic,asset_class,weight_pct,market_value_usd,shares_held',
      'MU,Micron Technology,US5951121038,US,XNAS,EQUITY,11.40,1000000,10000',
      'BABA,Alibaba,KYG017191142,CN,XSHG,EQUITY,2.50,200000,2000',
      'CASH,USD Cash,CASH000,US,XNYS,CASH,0.50,50000,50000',
    ].join('\n');

    const currCsv = [
      'ticker,name,isin,country_code,mic,asset_class,weight_pct,market_value_usd,shares_held',
      'MU,Micron Technology,US5951121038,US,XNAS,EQUITY,13.56,1200000,12000',
      '7203,Toyota Motor,JP3633400001,JP,XTKS,EQUITY,1.78,180000,9000',
    ].join('\n');

    const prev = parseAndFilterEtfHoldingsCsv('IWVL', prevCsv);
    expect(prev.holdings).toHaveLength(1);
    expect(prev.audit.rejected).toBe(2);

    const curr = parseAndFilterEtfHoldingsCsv('IWVL', currCsv);
    const diffs = detectRebalancingDiffs('IWVL', prev.holdings, curr.holdings, 0.5);
    expect(diffs).toHaveLength(2);
    expect(diffs.find((d) => d.ticker === 'MU')?.changeType).toBe('WEIGHT_INCREASE');
    expect(diffs.find((d) => d.ticker === '7203')?.changeType).toBe('ADDED');

    const tags = classifyValueStyleTags(['IWVL', 'DFIV', 'EFV']);
    expect(tags).toContain('sector_relative_value');
    expect(tags).toContain('deep_absolute_value');
    expect(tags).toContain('consensus_global_value');

    // Official iShares CSV format with preamble lines, quoted numbers, Location & Exchange names
    const isharesCsv = [
      'iShares Edge MSCI World Value Factor UCITS ETF',
      'Fund Holdings as of,"04-Dec-2026"',
      'Ticker,Name,Sector,Asset Class,Market Value,Weight (%),Quantity,Price,Location,Exchange,Currency,ISIN',
      'MU,"MICRON TECHNOLOGY INC",Information Technology,Equity,"891,200,000.00",13.56,"8,142,000",109.45,"United States","NASDAQ",USD,US5951121038',
      '7203,"TOYOTA MOTOR CORP",Consumer Discretionary,Equity,"117,000,000.00",1.78,"6,200,000",2845,"Japan","Tokyo Stock Exchange",JPY,JP3633400001',
      '005930,"SAMSUNG ELECTRONICS",Information Technology,Equity,"50,000,000.00",0.75,"1,000,000",50,"South Korea","Korea Exchange",KRW,KR7005930003',
      'USD,"USD CASH",Cash and/or Derivatives,Cash,"10,000,000.00",0.15,"10,000,000",1,"United States","New York Stock Exchange Inc.",USD,-',
    ].join('\n');

    const parsedIshares = parseAndFilterEtfHoldingsCsv('IWVL', isharesCsv);
    expect(parsedIshares.holdings).toHaveLength(2);
    expect(parsedIshares.holdings[0].countryCode).toBe('US');
    expect(parsedIshares.holdings[0].mic).toBe('XNAS');
    expect(parsedIshares.holdings[1].countryCode).toBe('JP');
    expect(parsedIshares.holdings[1].mic).toBe('XTKS');
    expect(parsedIshares.audit.rejected).toBe(2);
  });

  it('batches OpenFIGI jobs up to 100/request and separates shareClassFigi from venueFigi', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          { data: [{ figi: 'BBG000B9XRY4', compositeFIGI: 'BBG000B9XRY4', shareClassFIGI: 'BBG001S5V8V9', ticker: 'SHEL', name: 'Shell plc' }] },
        ]),
        { status: 200 },
      ),
    );

    const { entities, batchesSent } = await resolveOpenFigiBatch(
      [{ idType: 'ID_ISIN', idValue: 'GB00BP6MXD84', micCode: 'XLON' }],
      { fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(batchesSent).toBe(1);
    expect(entities[0].shareClassFigi).toBe('BBG001S5V8V9');
    expect(entities[0].venueFigi).toBe('BBG000B9XRY4');
  });

  it('pins providers=ecb on Frankfurter API v2 and caches FX snapshot', async () => {
    const url = buildFrankfurterEcbUrl('USD');
    expect(url).toContain('https://api.frankfurter.dev/v2/rates');
    expect(url).toContain('providers=ecb');

    const cache = new InMemoryCacheStore();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ base: 'USD', quote: 'EUR', rate: 0.94, date: '2026-12-04' }]), { status: 200 }),
    );
    const snap = await fetchEcbFxRates(cache, fetchMock as unknown as typeof fetch);
    expect(snap.provider).toBe('ecb');
    expect(snap.rates.EUR).toBe(0.94);
  });

  it('blocks EODHD in production without enterprise flag and caches quotes in MockMarketDataAdapter', async () => {
    expect(() => new EodhdAdapter('demo-key', 'production', false)).toThrow(/Enterprise/);
    const cache = new InMemoryCacheStore();
    const mock = new MockMarketDataAdapter(cache);
    const quote = await mock.getQuote('XLON', 'SHEL', true);
    expect(quote?.currency).toBe('GBX');
    expect(await cache.get('quote:XLON:SHEL')).toBeTruthy();
  });

  it('enforces SEC EDGAR <= 8 req/s rate limit, User-Agent header, end-date XBRL ordering, and Form 4 cluster buying', async () => {
    let now = 1000;
    const limiter = new SecRateLimiter(8, () => now);
    for (let i = 0; i < 8; i += 1) expect(limiter.tryAcquire()).toBe(true);
    expect(limiter.tryAcquire()).toBe(false);
    now += 1000;
    expect(limiter.tryAcquire()).toBe(true);

    await expect(fetchSecSubmissions('1467858', 'invalid-ua', limiter)).rejects.toThrow(/User-Agent/);

    const series = extractXbrlTimeSeriesByEndDate([
      { end: '2025-12-31', fy: 2025, val: 200 },
      { end: '2024-12-31', fy: 2025, val: 150 },
    ]);
    expect(series.map((s) => s.endDate)).toEqual(['2024-12-31', '2025-12-31']);

    const cluster = detectForm4ClusterBuying([
      { executiveName: 'Alice CEO', transactionCode: 'P', shares: 5000, pricePerShare: 50, transactionDate: '2026-11-15' },
      { executiveName: 'Bob CFO', transactionCode: 'P', shares: 3000, pricePerShare: 51, transactionDate: '2026-11-20' },
      { executiveName: 'Carol EVP', transactionCode: 'P', shares: 2000, pricePerShare: 52, transactionDate: '2026-12-01' },
    ]);
    expect(cluster.detected).toBe(true);
    expect(cluster.distinctExecutives).toHaveLength(3);
  });

  it('maps Japan EDINET 5-digit secCode 72030 -> 7203 and filters priority catalyst doc codes', () => {
    expect(mapEdinetSecCodeToXtksTicker('72030')).toBe('7203');
    const filtered = filterEdinetValueFilings(
      [
        { docID: 'S100A', secCode: '72030', filerName: 'Toyota', docTypeCode: '220', docDescription: 'Buyback', submitDateTime: '2026-12-05 09:00' },
        { docID: 'S100B', secCode: '72030', filerName: 'Toyota', docTypeCode: '999', docDescription: 'Noise', submitDateTime: '2026-12-05 09:00' },
        { docID: 'S100C', secCode: '99990', filerName: 'Outside', docTypeCode: '220', docDescription: 'Not in universe', submitDateTime: '2026-12-05 09:00' },
      ],
      new Set(['7203']),
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].xtksTicker).toBe('7203');
    expect(filtered[0].docCode).toBe('220');
  });

  it('enforces EU DSM Art. 15 snippet truncation in Marketaux adapter and redacts secrets in logs', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              uuid: 'u1',
              title: 'Shell buyback',
              snippet: 'X'.repeat(350),
              url: 'https://example.com/shell',
              source: 'example.com',
              language: 'en',
              published_at: '2026-12-05T00:00:00Z',
              entities: [{ symbol: 'SHEL' }],
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const items = await fetchMarketauxNews('test-key', ['SHEL'], fetchMock as unknown as typeof fetch);
    expect(items[0].shortSnippet.length).toBeLessThanOrEqual(240);

    const redacted = redactSecrets({ apiKey: 'secret123', nested: { authorization: 'Bearer abc.def' } }) as Record<string, unknown>;
    expect(redacted.apiKey).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).authorization).toBe('[REDACTED]');
  });

  it('registers all 7 anchor ETF sources, parses TwelveData /time_series bars, and fetches SEC filings', async () => {
    expect(Object.keys(ANCHOR_ETF_CSV_SOURCES)).toHaveLength(7);

    const tdFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          values: [
            { datetime: '2026-12-04', open: '108.0', high: '110.5', low: '107.5', close: '109.45', volume: '9000000' },
            { datetime: '2026-12-03', open: '106.0', high: '108.5', low: '105.5', close: '108.00', volume: '8500000' },
          ],
        }),
        { status: 200 },
      ),
    );
    const td = new TwelveDataAdapter('td-key', undefined, tdFetch as unknown as typeof fetch);
    const bars = await td.getDailyBars('lst-mu-xnas', 2);
    expect(tdFetch).toHaveBeenCalledTimes(1);
    expect(bars).toHaveLength(2);
    expect(bars[1].timestampSec).toBeGreaterThan(bars[0].timestampSec);

    const secFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          filings: {
            recent: {
              accessionNumber: ['0001-26-0001'],
              form: ['8-K'],
              filingDate: ['2026-12-04'],
              primaryDocDescription: ['HBM Supply Update'],
            },
          },
        }),
        { status: 200 },
      ),
    );
    const filings = await fetchUniverseSecFilings(
      'ValuePrism/1.0 (test@valueprism.app)',
      ['MU'],
      new SecRateLimiter(8),
      secFetch as unknown as typeof fetch,
    );
    expect(filings).toHaveLength(1);
    expect(filings[0].form).toBe('8-K');
  });
});

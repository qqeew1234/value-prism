import { describe, expect, it, vi } from 'vitest';
import { InMemoryCacheStore } from '@/worker/lib/cache';
import { runDailyUniverseSync } from '@/worker/services/sync/pipeline';

describe('6-Stage Daily Batch Sync Orchestrator', () => {
  it('runs all 6 stages end-to-end: ECB FX, quotes, EDINET filings, Gemini gate/triage/clustering, Value-Trap & briefing', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('frankfurter.dev')) {
        return new Response(
          JSON.stringify([
            { base: 'USD', quote: 'EUR', rate: 0.941, date: '2026-12-06' },
            { base: 'USD', quote: 'JPY', rate: 151.1, date: '2026-12-06' },
          ]),
          { status: 200 },
        );
      }
      if (url.includes('edinet-fsa.go.jp')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                docID: 'S100SYNC1',
                secCode: '72030',
                filerName: 'Toyota Motor Corporation',
                docTypeCode: '220',
                docDescription: 'Monthly Buyback Status Report',
                submitDateTime: '2026-12-06T06:00:00Z',
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    const cache = new InMemoryCacheStore();
    const record = await runDailyUniverseSync({
      env: { EDINET_API_KEY: 'test-edinet-key' },
      triggerSource: 'cron',
      maxReportsRefresh: 2,
      fetchImpl: fetchMock as unknown as typeof fetch,
      geminiClients: null,
      cacheOverride: cache,
      syntheticNewsBatch: [
        {
          externalId: 'art-1',
          title: 'Shell announces $3.5B quarterly share buyback programme',
          shortSnippet: 'Shell plc commenced a $3.5B buyback supported by free cash flow.',
          canonicalUrl: 'https://example.com/shell-buyback-1',
          sourceDomain: 'example.com',
          language: 'en',
          publishedAt: '2026-12-06T05:00:00.000Z',
          symbols: ['SHEL'],
        },
        {
          externalId: 'art-2',
          title: 'Shell announces $3.5B quarterly share buyback programme',
          shortSnippet: 'Shell plc commenced a $3.5B buyback supported by free cash flow.',
          canonicalUrl: 'https://example.org/shell-buyback-2',
          sourceDomain: 'example.org',
          language: 'en',
          publishedAt: '2026-12-06T05:30:00.000Z',
          symbols: ['SHEL'],
        },
        {
          externalId: 'art-noise',
          title: 'Micron shares tick up 0.2% in quiet midday trading',
          shortSnippet: 'Routine intraday market movement with no company announcement.',
          canonicalUrl: 'https://example.com/mu-noise',
          sourceDomain: 'example.com',
          language: 'en',
          publishedAt: '2026-12-06T05:45:00.000Z',
          symbols: ['MU'],
        },
        {
          externalId: 'art-non-universe',
          title: 'Emerging market stock surges on buyback',
          shortSnippet: 'Non-allowlisted equity outside the 7 developed value ETFs.',
          canonicalUrl: 'https://example.com/em-stock',
          sourceDomain: 'example.com',
          language: 'en',
          publishedAt: '2026-12-06T05:50:00.000Z',
          symbols: ['BABA'],
        },
      ],
    });

    expect(record.status).toBe('completed');
    expect(record.fxUpdated).toBeGreaterThanOrEqual(10);
    expect(record.quotesUpdated).toBeGreaterThanOrEqual(45);
    expect(record.filingsUpserted).toBe(1);
    expect(record.newsIngested).toBe(4);
    expect(record.allowlistRejected).toBe(1);
    expect(record.newsGatedOut).toBe(1);
    expect(record.newsClustersUpserted).toBe(1); // art-1 + art-2 merged via cosine >= 0.86
    expect(record.reportsRefreshed).toBe(2);
    expect(record.briefingsUpdated).toBe(1);
    expect(record.stepSummary).toHaveLength(7);
    expect(await cache.get('sync:latest')).toBeTruthy();
  });

  it('ingests iShares holdings CSV in etf_holdings stage and rejects emerging-market rows', async () => {
    const csv = [
      'Ticker,Name,Sector,Asset Class,Market Value,Weight (%),Quantity,Price,Location,Exchange,Currency,ISIN',
      'INGA,"ING GROEP NV",Financials,Equity,"85,000,000.00",1.85,"5,500,000",15.42,"Netherlands","Euronext Amsterdam",EUR,NL0011821202',
      'BABA,"ALIBABA GROUP",Consumer Discretionary,Equity,"20,000,000.00",0.40,"200,000",100,"China","Shanghai Stock Exchange",CNY,KYG017191142',
    ].join('\n');

    const record = await runDailyUniverseSync({
      env: {},
      triggerSource: 'manual_api',
      stages: ['etf_holdings'],
      syntheticHoldingsCsvByEtf: { IWVL: csv },
      cacheOverride: new InMemoryCacheStore(),
    });

    expect(record.status).toBe('completed');
    expect(record.allowlistRejected).toBe(1);
    expect(record.stepSummary[0].stage).toBe('etf_holdings');
    expect(record.stepSummary[0].status).toBe('ok');
    expect(record.stepSummary[0].count).toBe(1);
  });

  it('degrades gracefully to partial status when one upstream stage throws', async () => {
    const failingEdinetFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('edinet-fsa.go.jp')) {
        return new Response('Upstream error', { status: 503 });
      }
      return new Response(JSON.stringify([{ base: 'USD', quote: 'EUR', rate: 0.94, date: '2026-12-06' }]), {
        status: 200,
      });
    });

    const record = await runDailyUniverseSync({
      env: { EDINET_API_KEY: 'test-edinet-key' },
      triggerSource: 'manual_api',
      stages: ['fx_ecb', 'filings', 'daily_briefing'],
      fetchImpl: failingEdinetFetch as unknown as typeof fetch,
      geminiClients: null,
      cacheOverride: new InMemoryCacheStore(),
    });

    expect(record.status).toBe('partial');
    expect(record.stepSummary.find((s) => s.stage === 'filings')?.status).toBe('error');
    expect(record.stepSummary.find((s) => s.stage === 'fx_ecb')?.status).toBe('ok');
    expect(record.briefingsUpdated).toBe(1);
  });

  it('isolates EDINET failures from SEC filings in the filings stage', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('edinet-fsa.go.jp')) {
        return new Response('Forbidden', { status: 403 });
      }
      return new Response(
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
      );
    });

    const record = await runDailyUniverseSync({
      env: {
        EDINET_API_KEY: 'test-edinet-key',
        SEC_EDGAR_USER_AGENT: 'ValuePrism/1.0 (test@valueprism.app)',
      },
      triggerSource: 'manual_api',
      stages: ['filings'],
      fetchImpl: fetchImpl as unknown as typeof fetch,
      geminiClients: null,
      cacheOverride: new InMemoryCacheStore(),
    });

    const filingsStage = record.stepSummary.find((s) => s.stage === 'filings');
    expect(record.status).toBe('completed');
    expect(filingsStage?.status).toBe('ok');
    expect(record.filingsUpserted).toBeGreaterThanOrEqual(1);
    expect(filingsStage?.detail).toContain('EDINET unavailable');
  });

  it('runs credit-safe chunked Twelve Data sync with cursor advancement', async () => {
    const cache = new InMemoryCacheStore();
    const tdFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          status: 'ok',
          meta: { currency: 'USD' },
          values: [
            { datetime: '2026-12-04', open: '100.0', high: '102.0', low: '99.5', close: '101.50', volume: '1000000' },
            { datetime: '2026-12-03', open: '99.0', high: '100.5', low: '98.5', close: '100.00', volume: '900000' },
          ],
        }),
        { status: 200 },
      ),
    );

    const first = await runDailyUniverseSync({
      env: { TWELVE_DATA_API_KEY: 'td-test-key', TWELVE_DATA_DAILY_CAP: '700', TWELVE_DATA_MINUTE_CAP: '7' },
      triggerSource: 'manual_api',
      stages: ['quotes'],
      maxQuoteCredits: 3,
      fetchImpl: tdFetch as unknown as typeof fetch,
      cacheOverride: cache,
    });

    expect(first.status).toBe('completed');
    expect(first.quotesUpdated).toBe(3);
    expect(tdFetch).toHaveBeenCalledTimes(3);
    expect(await cache.get('sync:twelvedata:cursor')).toBe('3');
  });

  it('continues the quotes chunk past a per-symbol provider failure instead of aborting the stage', async () => {
    const cache = new InMemoryCacheStore();
    const tdFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('symbol=VTV')) {
        // Real Twelve Data shape for an invalid/unsupported symbol (HTTP 404):
        // previously returned null and broke the chunk on the first target.
        return new Response(
          JSON.stringify({
            status: 'error',
            code: 404,
            message: '**symbol** or **figi** parameter is missing or invalid.',
          }),
          { status: 404 },
        );
      }
      return new Response(
        JSON.stringify({
          status: 'ok',
          meta: { currency: 'USD' },
          values: [
            { datetime: '2026-12-04', open: '100.0', high: '102.0', low: '99.5', close: '101.50', volume: '1000000' },
            { datetime: '2026-12-03', open: '99.0', high: '100.5', low: '98.5', close: '100.00', volume: '900000' },
          ],
        }),
        { status: 200 },
      );
    });

    const record = await runDailyUniverseSync({
      env: { TWELVE_DATA_API_KEY: 'td-test-key', TWELVE_DATA_DAILY_CAP: '700', TWELVE_DATA_MINUTE_CAP: '7' },
      triggerSource: 'manual_api',
      stages: ['quotes'],
      maxQuoteCredits: 3,
      fetchImpl: tdFetch as unknown as typeof fetch,
      cacheOverride: cache,
    });

    // Budget of 3 attempts: VTV fails (404), the next two targets succeed.
    expect(record.status).toBe('completed');
    expect(record.quotesUpdated).toBe(2);
    expect(tdFetch).toHaveBeenCalledTimes(3);
    expect(record.stepSummary[0].detail).toContain('1 symbol failures');
    // Cursor advances past the failed symbol so tomorrow starts after it.
    expect(await cache.get('sync:twelvedata:cursor')).toBe('3');
  });

  it('skips unindexed securities in Option 2 (updateExistingOnly=true) while updating existing universe weights', async () => {
    const csv = [
      'Ticker,Name,Sector,Asset Class,Market Value,Weight (%),Quantity,Price,Location,Exchange,Currency,ISIN',
      'INGA,"ING GROEP NV",Financials,Equity,"85,000,000.00",1.95,"5,500,000",15.42,"Netherlands","Euronext Amsterdam",EUR,NL0011821202',
      'NEWUS,"UNINDEXED US CORP",Industrials,Equity,"10,000,000.00",0.25,"100,000",100.00,"United States","NYSE",USD,US9999999999',
    ].join('\n');

    const record = await runDailyUniverseSync({
      env: {},
      triggerSource: 'manual_api',
      stages: ['etf_holdings'],
      syntheticHoldingsCsvByEtf: { IWVL: csv },
      updateExistingOnly: true,
      cacheOverride: new InMemoryCacheStore(),
    });

    expect(record.status).toBe('completed');
    expect(record.stepSummary[0].count).toBe(1);
    expect(record.stepSummary[0].detail).toContain('1 unindexed skipped in existing-only mode');
  });

  it('ingests US Anchor ETF holdings via SEC EDGAR Form N-PORT and matches by ISIN + normalized issuer name', async () => {
    const nportXml = `
      <edgarSubmission>
        <formData>
          <genInfo><repPdDate>2026-09-30</repPdDate></genInfo>
          <invstOrSecs>
            <invstOrSec>
              <name>JPMorgan Chase &amp; Co.</name>
              <identifiers><isin value="US46625H1005"/></identifiers>
              <balance>1200000</balance>
              <curCd>USD</curCd>
              <valUSD>285000000</valUSD>
              <pctVal>3.85</pctVal>
              <assetCat>EC</assetCat>
              <invCountry>US</invCountry>
            </invstOrSec>
            <invstOrSec>
              <name>TOYOTA MOTOR CORP</name>
              <balance>900000</balance>
              <curCd>JPY</curCd>
              <valUSD>150000000</valUSD>
              <pctVal>2.10</pctVal>
              <assetCat>EC</assetCat>
              <invCountry>JP</invCountry>
            </invstOrSec>
          </invstOrSecs>
        </formData>
      </edgarSubmission>
    `;

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('efts.sec.gov')) {
        return new Response(
          JSON.stringify({
            hits: {
              hits: [
                {
                  _id: '0000036405-26-000660:primary_doc.xml',
                  _source: { adsh: '0000036405-26-000660', file_date: '2026-11-27', ciks: ['0000036405'] },
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('sec.gov/Archives/edgar/data')) {
        return new Response(nportXml, { status: 200 });
      }
      return new Response('<!DOCTYPE html><html></html>', { status: 200 });
    });

    const record = await runDailyUniverseSync({
      env: {
        SEC_EDGAR_USER_AGENT: 'ValuePrism/1.0 (test@valueprism.app)',
        ENABLE_LIVE_ETF_CSV: 'true',
      },
      triggerSource: 'manual_api',
      stages: ['etf_holdings'],
      fetchImpl: mockFetch as unknown as typeof fetch,
      cacheOverride: new InMemoryCacheStore(),
    });

    expect(record.status).toBe('completed');
    expect(record.stepSummary[0].status).toBe('ok');
    expect(record.stepSummary[0].count).toBeGreaterThanOrEqual(2);
    expect(record.stepSummary[0].detail).toContain('SEC N-PORT');
  });
});

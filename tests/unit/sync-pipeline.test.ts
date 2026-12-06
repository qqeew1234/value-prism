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
});

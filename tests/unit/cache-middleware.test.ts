import { describe, expect, it } from 'vitest';
import { isCacheableReadPath } from '@/worker/middleware/cache';
import { ScreenerParamsSchema } from '@/worker/schemas';

describe('HTTP cache eligibility (fail-closed for personalized reads)', () => {
  const check = (raw: string) => {
    const url = new URL(raw, 'http://localhost');
    return isCacheableReadPath(url.pathname, url);
  };

  it('caches plain public screener queries', () => {
    expect(check('/api/screener?countries=GB')).toBe(true);
    expect(check('/api/screener')).toBe(true);
  });

  it('never caches any watchlistOnly variant, including "false" which string-coerces to true', () => {
    for (const v of ['true', 'false', '1', '0', 'TRUE', 'banana']) {
      expect(check(`/api/screener?watchlistOnly=${v}`), `watchlistOnly=${v}`).toBe(false);
    }
  });

  it('excludes non-public and mutating paths', () => {
    expect(check('/api/health')).toBe(false);
    expect(check('/api/auth/me')).toBe(false);
    expect(check('/api/watchlist')).toBe(false);
    expect(check('/api/sync/health')).toBe(false);
  });

  it('includes public stock/etf reads', () => {
    expect(check('/api/stocks/BBG001S5V8V9')).toBe(true);
    expect(check('/api/stocks/BBG001S5V8V9/bars?range=6M')).toBe(true);
    expect(check('/api/etfs/IWVL')).toBe(true);
    expect(check('/api/pulse')).toBe(true);
  });
});

describe('ScreenerParamsSchema watchlistOnly parsing', () => {
  const parse = (qs: Record<string, string>) => ScreenerParamsSchema.safeParse(qs);

  it('parses "false"/"0" as false instead of Boolean("false") === true', () => {
    expect(parse({ watchlistOnly: 'false' }).success && parse({ watchlistOnly: 'false' }).data?.watchlistOnly).toBe(false);
    const zero = parse({ watchlistOnly: '0' });
    expect(zero.success && zero.data?.watchlistOnly).toBe(false);
  });

  it('parses "true"/"1" (any casing) as true and absence as undefined', () => {
    expect(parse({ watchlistOnly: 'true' }).data?.watchlistOnly).toBe(true);
    expect(parse({ watchlistOnly: 'TRUE' }).data?.watchlistOnly).toBe(true);
    expect(parse({ watchlistOnly: '1' }).data?.watchlistOnly).toBe(true);
    expect(parse({}).data?.watchlistOnly).toBeUndefined();
  });
});

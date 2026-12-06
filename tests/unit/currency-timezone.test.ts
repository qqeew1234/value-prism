import { describe, expect, it } from 'vitest';
import { convertCurrency, normalizeLondonPence } from '@/shared/currency';
import { assertUtcSeconds, formatExchangeLocalTime, getExchangeSessionStatus, MAJOR_EXCHANGE_SESSIONS } from '@/shared/timezone';

describe('Currency Normalization & Multi-Exchange Timezone Formatting', () => {
  it('normalizes London pence (GBX and GBp) by dividing by 100 to GBP', () => {
    const gbx = normalizeLondonPence(2584.5, 'GBX');
    expect(gbx.price).toBeCloseTo(25.845, 5);
    expect(gbx.currency).toBe('GBP');
    expect(gbx.wasPence).toBe(true);

    const gbpLower = normalizeLondonPence(742.6, 'GBp');
    expect(gbpLower.price).toBeCloseTo(7.426, 5);
    expect(gbpLower.currency).toBe('GBP');

    const usd = normalizeLondonPence(109.45, 'USD');
    expect(usd.price).toBe(109.45);
    expect(usd.wasPence).toBe(false);
  });

  it('converts GBX to USD accurately via ECB rates', () => {
    const rates = { GBP: 0.785, EUR: 0.942, JPY: 151.4 };
    const usdPrice = convertCurrency(2584.5, 'GBX', 'USD', rates);
    expect(usdPrice).toBeCloseTo(25.845 / 0.785, 4);
  });

  it('rejects millisecond timestamps and validates UTC seconds', () => {
    expect(assertUtcSeconds(1733400000)).toBe(1733400000);
    expect(() => assertUtcSeconds(Date.now())).toThrow();
    expect(() => assertUtcSeconds(1733400000.5)).toThrow();
  });

  it('formats DST-safe exchange local time across winter and summer boundaries', () => {
    // 2026-07-15 14:00:00 UTC (Summer: NY EDT = UTC-4 -> 10:00, London BST = UTC+1 -> 15:00)
    const summerUtc = Math.floor(Date.parse('2026-07-15T14:00:00Z') / 1000);
    expect(formatExchangeLocalTime(summerUtc, 'America/New_York').localTime).toBe('10:00');
    expect(formatExchangeLocalTime(summerUtc, 'Europe/London').localTime).toBe('15:00');

    // 2026-12-04 14:00:00 UTC (Winter: NY EST = UTC-5 -> 09:00, London GMT = UTC+0 -> 14:00)
    const winterUtc = Math.floor(Date.parse('2026-12-04T14:00:00Z') / 1000);
    expect(formatExchangeLocalTime(winterUtc, 'America/New_York').localTime).toBe('09:00');
    expect(formatExchangeLocalTime(winterUtc, 'Europe/London').localTime).toBe('14:00');

    const nySpec = MAJOR_EXCHANGE_SESSIONS.find((s) => s.mic === 'XNYS')!;
    const lonSpec = MAJOR_EXCHANGE_SESSIONS.find((s) => s.mic === 'XLON')!;
    expect(getExchangeSessionStatus(nySpec, winterUtc).status).toBe('CLOSED'); // 09:00 < 09:30 open
    expect(getExchangeSessionStatus(lonSpec, winterUtc).status).toBe('OPEN'); // 14:00 in 08:00-16:30
  });
});

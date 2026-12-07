import { describe, expect, it } from 'vitest';
import {
  computeFactorPercentiles,
  computePairwiseEtfOverlap,
  computePortfolioXRay,
  computeRange52W,
  computeSmaSeries,
  normalizeBarsToPctReturn,
} from '@/shared/analytics';
import {
  SEED_ANCHOR_ETFS,
  SEED_HOLDINGS,
  SEED_LISTINGS,
  SEED_SECURITIES,
  generateDeterministicBarsForListing,
} from '@/worker/db/seedData';

describe('Value Prism Shared Analytics Utilities', () => {
  const primaryTickerBySecId = new Map<string, string>();
  for (const l of SEED_LISTINGS) {
    if (l.isPrimary || !primaryTickerBySecId.has(l.securityId)) {
      primaryTickerBySecId.set(l.securityId, l.localTicker);
    }
  }

  it('computes symmetric 7x7 ETF pairwise overlap with 100% diagonal and bounded [0, 100] values', () => {
    const { etfTickers, matrix } = computePairwiseEtfOverlap(
      SEED_ANCHOR_ETFS,
      SEED_HOLDINGS,
      SEED_SECURITIES,
      primaryTickerBySecId,
    );

    expect(etfTickers).toHaveLength(7);
    for (const a of etfTickers) {
      expect(matrix[a][a].countOverlapPct).toBe(100);
      expect(matrix[a][a].weightOverlapPct).toBe(100);
      for (const b of etfTickers) {
        const ab = matrix[a][b];
        const ba = matrix[b][a];
        expect(ab.sharedCount).toBe(ba.sharedCount);
        expect(ab.weightOverlapPct).toBeCloseTo(ba.weightOverlapPct, 1);
        expect(ab.weightOverlapPct).toBeGreaterThanOrEqual(0);
        expect(ab.weightOverlapPct).toBeLessThanOrEqual(100);
        expect(ab.countOverlapPct).toBeGreaterThanOrEqual(0);
        expect(ab.countOverlapPct).toBeLessThanOrEqual(100);
      }
    }
  });

  it('computes Portfolio X-Ray with automatic 100% normalization and look-through breakdowns', () => {
    const res = computePortfolioXRay(
      [
        { ticker: 'IWVL', weightPct: 30 },
        { ticker: 'AVDV', weightPct: 20 },
      ],
      SEED_ANCHOR_ETFS,
      SEED_HOLDINGS,
      SEED_SECURITIES,
      primaryTickerBySecId,
    );

    const allocSum = res.normalizedAllocations.reduce((acc, a) => acc + a.weightPct, 0);
    expect(allocSum).toBeCloseTo(100, 1);
    expect(res.weightedTerPct).toBeGreaterThan(0);
    expect(res.weightedPe).toBeGreaterThan(0);
    expect(res.weightedFScore).toBeGreaterThan(0);
    expect(res.uniqueSecuritiesCount).toBeGreaterThan(10);
    expect(res.topHoldings.length).toBeGreaterThan(0);
    expect(res.sectorBreakdown.length).toBeGreaterThan(0);
    expect(res.countryBreakdown.length).toBeGreaterThan(0);
  });

  it('computes SMA, 52W range, and normalized % returns strictly in UTC seconds', () => {
    const listing = SEED_LISTINGS[0];
    const bars = generateDeterministicBarsForListing(listing, 180);

    const sma20 = computeSmaSeries(bars, 20);
    const sma50 = computeSmaSeries(bars, 50);
    expect(sma20).toHaveLength(180 - 20 + 1);
    expect(sma50).toHaveLength(180 - 50 + 1);
    expect(sma20[0].timestampSec).toBeLessThan(9_999_999_999);

    const range = computeRange52W(bars);
    expect(range.high).toBeGreaterThanOrEqual(range.low);
    expect(range.positionPct).toBeGreaterThanOrEqual(0);
    expect(range.positionPct).toBeLessThanOrEqual(100);

    const norm = normalizeBarsToPctReturn(bars);
    expect(norm).toHaveLength(bars.length);
    expect(norm[0].pctReturn).toBe(0);
  });

  it('computes 5-axis quantitative factor percentiles within [0, 100]', () => {
    const target = SEED_SECURITIES[0];
    const peers = SEED_SECURITIES.filter((s) => s.gicsSector === target.gicsSector);
    const profile = computeFactorPercentiles(target, peers, SEED_SECURITIES);

    for (const score of [
      profile.value,
      profile.cashFlow,
      profile.quality,
      profile.shareholderReturn,
      profile.etfConsensus,
    ]) {
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
    expect(profile.sampleSize).toBeGreaterThan(0);
  });
});

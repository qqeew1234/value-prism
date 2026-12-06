import { createAllowlistAuditor, type AllowlistAuditMetrics } from '@/shared/allowlist';
import type { ValueStyleTag } from '@/shared/types';

export interface RawEtfHoldingRow {
  ticker: string;
  name: string;
  isin: string;
  countryCode: string;
  mic: string;
  assetClass: string;
  weightPct: number;
  marketValueUsd: number;
  sharesHeld: number;
}

export interface IngestedEtfHolding extends RawEtfHoldingRow {
  etfTicker: string;
}

export interface RebalancingDiffRecord {
  etfTicker: string;
  isin: string;
  ticker: string;
  name: string;
  changeType: 'ADDED' | 'REMOVED' | 'WEIGHT_INCREASE' | 'WEIGHT_DECREASE';
  previousWeightPct: number;
  newWeightPct: number;
  weightDeltaPct: number;
}

/**
 * Parses iShares / Rule 6c-11 style ETF holdings CSV rows and strictly enforces
 * the 23-country + 24-MIC developed-market equity allowlist.
 */
export function parseAndFilterEtfHoldingsCsv(
  etfTicker: string,
  csvContent: string,
): { holdings: IngestedEtfHolding[]; audit: AllowlistAuditMetrics } {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { holdings: [], audit: createAllowlistAuditor().snapshot() };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);

  const auditor = createAllowlistAuditor();
  const holdings: IngestedEtfHolding[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const countryCode = cols[idx('country_code')] ?? '';
    const mic = cols[idx('mic')] ?? '';
    const assetClass = cols[idx('asset_class')] ?? 'EQUITY';
    const ticker = cols[idx('ticker')] ?? '';

    const check = auditor.validate({ symbol: ticker, countryCode, mic, assetClass });
    if (!check.allowed) continue;

    holdings.push({
      etfTicker: etfTicker.toUpperCase(),
      ticker,
      name: cols[idx('name')] ?? ticker,
      isin: cols[idx('isin')] ?? '',
      countryCode: countryCode.toUpperCase(),
      mic: mic.toUpperCase(),
      assetClass: assetClass.toUpperCase(),
      weightPct: Number.parseFloat(cols[idx('weight_pct')] ?? '0') || 0,
      marketValueUsd: Number.parseFloat(cols[idx('market_value_usd')] ?? '0') || 0,
      sharesHeld: Number.parseInt(cols[idx('shares_held')] ?? '0', 10) || 0,
    });
  }

  return { holdings, audit: auditor.snapshot() };
}

/**
 * Detects additions, deletions, and material weight changes (> 50 bps = 0.50%)
 * between consecutive ETF holding snapshots (especially May/Nov MSCI reviews).
 */
export function detectRebalancingDiffs(
  etfTicker: string,
  previous: IngestedEtfHolding[],
  current: IngestedEtfHolding[],
  thresholdPct = 0.5,
): RebalancingDiffRecord[] {
  const prevMap = new Map(previous.map((h) => [h.isin, h]));
  const currMap = new Map(current.map((h) => [h.isin, h]));
  const diffs: RebalancingDiffRecord[] = [];

  for (const [isin, curr] of currMap) {
    const prev = prevMap.get(isin);
    if (!prev) {
      diffs.push({
        etfTicker,
        isin,
        ticker: curr.ticker,
        name: curr.name,
        changeType: 'ADDED',
        previousWeightPct: 0,
        newWeightPct: curr.weightPct,
        weightDeltaPct: Number(curr.weightPct.toFixed(2)),
      });
    } else {
      const delta = Number((curr.weightPct - prev.weightPct).toFixed(2));
      if (Math.abs(delta) >= thresholdPct) {
        diffs.push({
          etfTicker,
          isin,
          ticker: curr.ticker,
          name: curr.name,
          changeType: delta > 0 ? 'WEIGHT_INCREASE' : 'WEIGHT_DECREASE',
          previousWeightPct: prev.weightPct,
          newWeightPct: curr.weightPct,
          weightDeltaPct: delta,
        });
      }
    }
  }

  for (const [isin, prev] of prevMap) {
    if (!currMap.has(isin)) {
      diffs.push({
        etfTicker,
        isin,
        ticker: prev.ticker,
        name: prev.name,
        changeType: 'REMOVED',
        previousWeightPct: prev.weightPct,
        newWeightPct: 0,
        weightDeltaPct: Number((-prev.weightPct).toFixed(2)),
      });
    }
  }

  return diffs;
}

export function classifyValueStyleTags(etfTickers: string[]): ValueStyleTag[] {
  const upper = new Set(etfTickers.map((t) => t.toUpperCase()));
  const tags: ValueStyleTag[] = [];
  if (upper.has('IWVL') || upper.has('XDEV') || upper.has('VLUE')) tags.push('sector_relative_value');
  if (upper.has('DFIV') || upper.has('EFV')) tags.push('deep_absolute_value');
  if (upper.has('AVDV')) tags.push('small_cap_value');
  if (upper.has('VTV')) tags.push('cap_weighted_value');
  if (upper.size >= 3) tags.push('consensus_global_value');
  return tags;
}

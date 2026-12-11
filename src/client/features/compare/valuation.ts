import { formatCurrencyValue, formatMultiple, formatPct } from '@/shared/currency';
import type { CompareSecurityItem } from '@/shared/types';

export interface ValuationRow {
  label: string;
  values: string[];
  best: number;
}

export function bestIdx(vals: number[], higherIsBetter: boolean): number {
  let best = -1;
  for (let i = 0; i < vals.length; i += 1) {
    const v = vals[i];
    if (!Number.isFinite(v) || (!higherIsBetter && v <= 0)) continue;
    if (best === -1 || (higherIsBetter ? v > vals[best] : v < vals[best])) {
      best = i;
    }
  }
  return best;
}

export function buildValuationRows(
  items: CompareSecurityItem[],
  range: '1M' | '3M' | '6M' | '1Y',
): ValuationRow[] {
  return [
    {
      label: 'Primary Price',
      values: items.map((it) => formatCurrencyValue(it.primaryListing.lastPrice, it.primaryListing.currency)),
      best: -1,
    },
    {
      label: `${range} Return`,
      values: items.map((it) => formatPct(it.periodReturnPct)),
      best: bestIdx(
        items.map((it) => it.periodReturnPct),
        true,
      ),
    },
    {
      label: 'Market Cap (USD)',
      values: items.map((it) => `$${it.security.marketCapUsdBillions.toFixed(1)}B`),
      best: -1,
    },
    {
      label: 'Forward P/E',
      values: items.map((it) => formatMultiple(it.security.fwdPe)),
      best: bestIdx(
        items.map((it) => it.security.fwdPe),
        false,
      ),
    },
    {
      label: 'Price / Book (P/B)',
      values: items.map((it) => formatMultiple(it.security.pbRatio)),
      best: bestIdx(
        items.map((it) => it.security.pbRatio),
        false,
      ),
    },
    {
      label: 'EV / CFO',
      values: items.map((it) => (it.security.evToCfo > 0 ? formatMultiple(it.security.evToCfo) : 'N/A (Fin)')),
      best: bestIdx(
        items.map((it) => it.security.evToCfo),
        false,
      ),
    },
    {
      label: 'FCF Yield',
      values: items.map((it) => `${it.security.fcfYieldPct.toFixed(1)}%`),
      best: bestIdx(
        items.map((it) => it.security.fcfYieldPct),
        true,
      ),
    },
    {
      label: 'Dividend Yield',
      values: items.map((it) => `${it.security.dividendYieldPct.toFixed(2)}%`),
      best: bestIdx(
        items.map((it) => it.security.dividendYieldPct),
        true,
      ),
    },
    {
      label: 'Buyback Yield',
      values: items.map((it) => `${it.security.buybackYieldPct.toFixed(2)}%`),
      best: bestIdx(
        items.map((it) => it.security.buybackYieldPct),
        true,
      ),
    },
    {
      label: 'Total Shareholder Yield',
      values: items.map((it) => `${it.security.shareholderYieldPct.toFixed(2)}%`),
      best: bestIdx(
        items.map((it) => it.security.shareholderYieldPct),
        true,
      ),
    },
    {
      label: 'Piotroski F-Score',
      values: items.map((it) => `${it.security.piotroskiFScore} / 9`),
      best: bestIdx(
        items.map((it) => it.security.piotroskiFScore),
        true,
      ),
    },
    {
      label: 'Anchor ETF Overlap',
      values: items.map((it) => `${it.security.etfOverlapCount} / 7`),
      best: bestIdx(
        items.map((it) => it.security.etfOverlapCount),
        true,
      ),
    },
    {
      label: 'AI Value-Trap Status',
      values: items.map((it) => (it.valueTrapReport?.thesisStatus ?? 'intact').replace(/_/g, ' ')),
      best: -1,
    },
  ];
}

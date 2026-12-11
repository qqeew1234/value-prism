import { PAGE_SIZE } from './screener.constants';
import type { ScreenerFilterValues } from './screener.types';

/**
 * Single builder for both the shareable URL (defaults omitted) and the API query
 * (defaults materialized, pagination/watchlist included).
 */
export function buildScreenerParams(
  v: ScreenerFilterValues,
  opts: { omitDefaults: boolean; watchlistOnly?: boolean; page?: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (v.countries.length) params.set('countries', v.countries.join(','));
  if (v.regions.length) params.set('regions', v.regions.join(','));
  if (v.sectors.length) params.set('sectors', v.sectors.join(','));
  if (v.etfs.length) params.set('etfs', v.etfs.join(','));
  if (v.styles.length) params.set('styles', v.styles.join(','));
  if (v.minFScore > 0) params.set('minFScore', String(v.minFScore));
  if (v.minOverlap > 0) params.set('minOverlap', String(v.minOverlap));
  if (v.maxFwdPe) params.set('maxFwdPe', v.maxFwdPe);
  if (v.maxPb) params.set('maxPb', v.maxPb);
  if (v.minFcfYield) params.set('minFcfYield', v.minFcfYield);
  if (v.minShareholderYield) params.set('minShareholderYield', v.minShareholderYield);
  if (v.thesisStatus) params.set('thesisStatus', v.thesisStatus);
  if (!opts.omitDefaults || v.currency !== 'NATIVE') params.set('currency', v.currency);
  if (!opts.omitDefaults || v.sortBy !== 'marketCapUsdBillions') params.set('sortBy', v.sortBy);
  if (!opts.omitDefaults || v.sortDir !== 'desc') params.set('sortDir', v.sortDir);
  if (v.q.trim()) params.set('q', v.q.trim());
  if (!opts.omitDefaults) {
    if (opts.watchlistOnly) params.set('watchlistOnly', 'true');
    params.set('limit', String(PAGE_SIZE));
    params.set('offset', String((opts.page ?? 0) * PAGE_SIZE));
  }
  return params;
}

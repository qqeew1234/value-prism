import { useEffect, useState } from 'react';
import { fetchJson } from '@/client/lib/api';
import { cachedFetchJson, peekCachedJson } from '@/client/lib/apiCache';
import type { ScreenerRow } from '@/worker/db/repository';
import { buildScreenerParams } from './screener.params';
import type { ScreenerFilterValues } from './screener.types';

/**
 * Screener data fetching, preserved verbatim from the original page component:
 * numeric-filter validation, synchronous cache peek, watchlistOnly cache bypass,
 * and cancellation-flag semantics are intentionally unchanged (this hook does not
 * delegate to useApiResource, whose error/loading semantics differ).
 */
export function useScreenerResults(args: {
  filterValues: ScreenerFilterValues;
  debouncedQ: string;
  watchlistOnly: boolean;
  page: number;
}) {
  const { filterValues, debouncedQ, watchlistOnly, page } = args;
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [rows, setRows] = useState<ScreenerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const invalidNumeric = [
      filterValues.maxFwdPe,
      filterValues.maxPb,
      filterValues.minFcfYield,
      filterValues.minShareholderYield,
    ].some(
      (v) => v.trim() !== '' && !Number.isFinite(Number(v)),
    );
    if (invalidNumeric) {
      setError('Enter valid numeric values for the quantitative filters.');
      setLoading(false);
      return;
    }
    setError(null);

    const params = buildScreenerParams(
      { ...filterValues, q: debouncedQ },
      { omitDefaults: false, watchlistOnly, page },
    );

    const url = `/api/screener?${params.toString()}`;
    const cached = !watchlistOnly ? peekCachedJson<{ rows?: ScreenerRow[]; totalCount?: number }>(url) : null;
    if (cached) {
      setRows(cached.rows ?? []);
      setTotalCount(cached.totalCount ?? (cached.rows?.length ?? 0));
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const req = watchlistOnly
      ? fetchJson<{ rows?: ScreenerRow[]; totalCount?: number }>(url)
      : cachedFetchJson<{ rows?: ScreenerRow[]; totalCount?: number }>(url);
    req
      .then((data) => {
        if (cancelled) return;
        setRows(data.rows ?? []);
        setTotalCount(data.totalCount ?? (data.rows?.length ?? 0));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load screener results.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filterValues, debouncedQ, page, watchlistOnly, retryCount]);

  const retry = () => setRetryCount((c) => c + 1);

  return { rows, totalCount, loading, error, retry };
}

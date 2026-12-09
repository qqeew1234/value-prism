import { useCallback, useEffect, useState } from 'react';
import { cachedFetchJson, peekCachedJson } from './apiCache';

export interface ApiResource<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
  refetch: () => void;
}

/**
 * Shared loader for cacheable GET reads.
 * - Seeds synchronously from the in-memory cache (peek) to avoid first-paint skeletons.
 * - Keeps the previous payload visible while a changed URL refetches.
 * - Surfaces failures as `error` instead of silently leaving a skeleton forever.
 * - Cancellation uses a flag because `cachedFetchJson` dedupes in-flight requests
 *   across components; aborting the shared promise would break other subscribers.
 */
export function useApiResource<T>(url: string | null): ApiResource<T> {
  const [data, setData] = useState<T | null>(() => (url ? peekCachedJson<T>(url) : null));
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(url && !peekCachedJson<T>(url)));
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!url) {
      setLoading(false);
      return;
    }
    const cached = peekCachedJson<T>(url);
    if (cached !== null) setData(cached);
    setError(null);
    setLoading(cached === null);
    let cancelled = false;
    cachedFetchJson<T>(url)
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [url, retryCount]);

  const refetch = useCallback(() => setRetryCount((c) => c + 1), []);

  return { data, error, loading, refetch };
}

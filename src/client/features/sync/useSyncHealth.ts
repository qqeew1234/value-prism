import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchJson } from '@/client/lib/api';
import type { SyncHealthReport } from '@/shared/types';

const AUTO_REFRESH_MS = 60_000;
const TICK_MS = 30_000;

/**
 * Sync health loading state machine, preserved verbatim from the original page:
 * in-flight guard, 60s auto-refresh, 30s relative-time tick.
 */
export function useSyncHealth() {
  const [data, setData] = useState<SyncHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const inFlightRef = useRef(false);

  const load = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setRefreshing(true);
    try {
      const report = await fetchJson<SyncHealthReport>('/api/sync/health');
      setData(report);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sync health.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const refreshTimer = setInterval(() => void load(), AUTO_REFRESH_MS);
    const tickTimer = setInterval(() => setNowTick(Date.now()), TICK_MS);
    return () => {
      clearInterval(refreshTimer);
      clearInterval(tickTimer);
    };
  }, [load]);

  return { data, loading, refreshing, error, nowTick, load };
}

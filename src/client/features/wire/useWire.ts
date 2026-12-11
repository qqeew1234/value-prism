import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchJson } from '@/client/lib/api';
import { invalidateApiCache, peekCachedJson } from '@/client/lib/apiCache';
import type { FilingRegime } from '@/shared/types';
import type { SyncStatusResponse, WireResponse } from './wire.types';

/**
 * Wire feature state, preserved verbatim from the original page: cached initial
 * paint, request-id race guard, 300ms debounce, sync-status load, and the
 * manual-sync handler (button visibility gating lives in the header section).
 */
export function useWire() {
  const [data, setData] = useState<WireResponse>(
    () => peekCachedJson<WireResponse>('/api/wire?') ?? { news: [], filings: [] },
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatusResponse | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [regime, setRegime] = useState<'' | FilingRegime>('');
  const [catalystType, setCatalystType] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [wireLoading, setWireLoading] = useState(() => peekCachedJson<WireResponse>('/api/wire?') === null);
  const [wireError, setWireError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const wireRequestRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const loadWire = useCallback(() => {
    const params = new URLSearchParams();
    if (regime) params.set('regime', regime);
    if (catalystType) params.set('catalystType', catalystType);
    if (debouncedQ) params.set('q', debouncedQ);

    const requestId = ++wireRequestRef.current;
    setWireLoading(true);
    fetchJson<WireResponse>(`/api/wire?${params.toString()}`)
      .then((d) => {
        if (wireRequestRef.current !== requestId) return;
        setData(d);
        setWireError(null);
      })
      .catch((err: unknown) => {
        if (wireRequestRef.current !== requestId) return;
        setWireError(err instanceof Error ? err.message : 'Failed to load wire data.');
      })
      .finally(() => {
        if (wireRequestRef.current === requestId) setWireLoading(false);
      });
  }, [regime, catalystType, debouncedQ]);

  const loadSyncStatus = useCallback(() => {
    fetchJson<SyncStatusResponse>('/api/sync/status')
      .then((d) => setSyncStatus(d))
      .catch((err: unknown) => {
        setSyncMessage(err instanceof Error ? err.message : 'Failed to load sync status.');
      });
  }, []);

  useEffect(() => {
    loadWire();
  }, [loadWire]);

  useEffect(() => {
    loadSyncStatus();
  }, [loadSyncStatus]);

  const handleManualSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncMessage(null);
    try {
      await fetchJson('/api/jobs/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxReportsRefresh: 3, updateExistingOnly: true }),
      });
      invalidateApiCache();
      loadSyncStatus();
      loadWire();
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Batch sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  return {
    data,
    syncStatus,
    syncing,
    regime,
    setRegime,
    catalystType,
    setCatalystType,
    q,
    setQ,
    wireLoading,
    wireError,
    syncMessage,
    loadWire,
    handleManualSync,
  };
}

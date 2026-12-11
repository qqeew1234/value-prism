import { useState } from 'react';
import { useApiResource } from '@/client/lib/useApiResource';
import type { EtfsResponse, OverlapResponse } from './etf.types';

/**
 * Etfs page data + overlap-interaction state, preserved from the original page:
 * two independent useApiResource loads and the overlap mode/pair selection state.
 */
export function useEtfsPage() {
  const {
    data,
    error: etfsError,
    refetch: refetchEtfs,
  } = useApiResource<EtfsResponse>('/api/etfs');
  const { data: overlap, error: overlapError, refetch: refetchOverlap } =
    useApiResource<OverlapResponse>('/api/etfs/overlap');
  const [overlapMode, setOverlapMode] = useState<'weight' | 'count'>('weight');
  const [selectedPair, setSelectedPair] = useState<{ a: string; b: string }>({ a: 'IWVL', b: 'EFV' });

  return {
    data,
    etfsError,
    refetchEtfs,
    overlap,
    overlapError,
    refetchOverlap,
    overlapMode,
    setOverlapMode,
    selectedPair,
    setSelectedPair,
  };
}

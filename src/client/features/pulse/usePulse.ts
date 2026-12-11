import { useState } from 'react';
import { useApiResource } from '@/client/lib/useApiResource';
import type { CatalystType } from '@/shared/types';
import type { PulseResponse } from './pulse.types';

/**
 * Pulse data + catalyst filter + derived leader lists, preserved from the
 * original page component (sort orders and slices unchanged).
 */
export function usePulse() {
  const { data, error, refetch } = useApiResource<PulseResponse>('/api/pulse');
  const [catalystFilter, setCatalystFilter] = useState<'all' | CatalystType>('all');

  const securities = data?.treemapSecurities ?? [];
  const filteredWire = !data
    ? []
    : catalystFilter === 'all'
      ? data.catalystWire
      : data.catalystWire.filter((n) => n.catalystType === catalystFilter);

  const topGainers = [...securities].sort((a, b) => b.dayChangePct - a.dayChangePct).slice(0, 4);
  const topDecliners = [...securities].sort((a, b) => a.dayChangePct - b.dayChangePct).slice(0, 4);
  const topYielders = [...securities]
    .sort((a, b) => b.shareholderYieldPct - a.shareholderYieldPct)
    .slice(0, 4);
  const deepQuality = [...securities]
    .filter((s) => s.piotroskiFScore >= 7 && s.fwdPe > 0)
    .sort((a, b) => a.fwdPe - b.fwdPe)
    .slice(0, 4);

  return {
    data,
    error,
    refetch,
    catalystFilter,
    setCatalystFilter,
    filteredWire,
    topGainers,
    topDecliners,
    topYielders,
    deepQuality,
  };
}

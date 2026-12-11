import type { AnchorEtf, EtfPairOverlap, RebalancingDiff, Security } from '@/shared/types';

export interface EtfsResponse {
  etfs: Array<AnchorEtf & { indexedHoldingsCount?: number }>;
  sectorBreakdownByEtf: Record<string, Array<{ sector: string; weightPct: number }>>;
  consensusHoldings: Array<Security & { primaryTicker: string; etfWeights: Array<{ etfTicker: string; weightPct: number }> }>;
  rebalancingDiffs: RebalancingDiff[];
}

export interface OverlapResponse {
  etfTickers: string[];
  matrix: Record<string, Record<string, EtfPairOverlap>>;
}

import type { AnchorEtf, ExchangeListing, RebalancingDiff, Security, ThesisStatus } from '@/shared/types';

export interface EtfHoldingRow extends Security {
  primaryListing: ExchangeListing;
  thesisStatus: ThesisStatus;
  weightPct: number;
  marketValueUsdMillions: number;
  sharesHeld: number;
  asOfDate: string;
}

export interface EtfDetailResponse {
  etf: AnchorEtf & { indexedHoldingsCount: number };
  sectorBreakdown: Array<{ sector: string; weightPct: number }>;
  countryBreakdown: Array<{ countryCode: string; region: string; count: number; weightPct: number }>;
  holdings: EtfHoldingRow[];
  rebalancingDiffs: RebalancingDiff[];
  peerEtfs: AnchorEtf[];
}

import type { NewsEventCluster, RegulatoryFiling, SyncRunRecord } from '@/shared/types';

export interface WireResponse {
  news: NewsEventCluster[];
  filings: RegulatoryFiling[];
  /** Full filtered counts (lists are server-capped) — present on fresh responses. */
  newsTotal?: number;
  filingsTotal?: number;
}

export interface SyncStatusResponse {
  cronSchedule: string;
  adapters: Record<string, string>;
  marketDataQuota?: {
    dailyUsed: number;
    dailyCap: number;
    minuteUsed: number;
    minuteCap: number;
    restrictedExchanges: string[];
  };
  latestRun: SyncRunRecord | null;
  recentRuns: SyncRunRecord[];
}

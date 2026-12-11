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
  /** True when /api/jobs/* requires SYNC_ADMIN_TOKEN (production): the browser
   *  manual-sync button can then never succeed, so it is hidden instead of
   *  always failing with 401. */
  tokenProtected?: boolean;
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

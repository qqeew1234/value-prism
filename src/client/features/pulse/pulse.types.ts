import type { ExchangeSessionStatus } from '@/shared/timezone';
import type { DailyBriefing, NewsEventCluster, RegulatoryFiling } from '@/shared/types';
import type { ScreenerRow } from '@/worker/db/repository';

export interface PulseResponse {
  exchangeSessions: ExchangeSessionStatus[];
  briefing: DailyBriefing;
  treemapSecurities: ScreenerRow[];
  catalystWire: NewsEventCluster[];
  recentFilings: RegulatoryFiling[];
  fx?: {
    asOfDate: string;
    rates: Record<string, number>;
  };
}

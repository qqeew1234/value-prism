import type { CatalystType } from '@/shared/types';

export const FX_DISPLAY_CURRENCIES = ['EUR', 'JPY', 'GBP', 'CHF', 'CAD', 'AUD', 'SEK', 'HKD'];

export const CATALYST_FILTERS: Array<{ id: 'all' | CatalystType; label: string }> = [
  { id: 'all', label: 'All Signals' },
  { id: 'buyback', label: 'Buybacks' },
  { id: 'dividend', label: 'Dividends' },
  { id: 'insider_cluster', label: 'Insider Cluster' },
  { id: 'activist_stake', label: 'Activist >5%' },
  { id: 'governance_reform', label: 'Governance' },
  { id: 'mna_spinoff', label: 'M&A / Spin-off' },
];

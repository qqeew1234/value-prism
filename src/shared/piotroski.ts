import type { PiotroskiSignals } from './types';

/** Canonical 9-signal display rows shared by Compare and Stock Workbench matrices. */
export const PIOTROSKI_SIGNAL_ROWS: Array<{
  key: keyof PiotroskiSignals;
  label: string;
  group: string;
}> = [
  { key: 'roaPositive', label: 'ROA > 0', group: 'Profitability' },
  { key: 'cfoPositive', label: 'CFO > 0', group: 'Profitability' },
  { key: 'roaImproving', label: 'ΔROA > 0', group: 'Profitability' },
  { key: 'accrualQuality', label: 'CFO > Net Income', group: 'Profitability' },
  { key: 'leverageDecreasing', label: 'Lower Leverage', group: 'Balance Sheet' },
  { key: 'liquidityImproving', label: 'Higher Current Ratio', group: 'Balance Sheet' },
  { key: 'noDilution', label: 'No Share Dilution', group: 'Balance Sheet' },
  { key: 'grossMarginImproving', label: 'Higher Gross Margin', group: 'Efficiency' },
  { key: 'assetTurnoverImproving', label: 'Higher Asset Turnover', group: 'Efficiency' },
];

export interface PiotroskiInput {
  netIncome: number;
  operatingCashFlow: number;
  roaCurrent: number;
  roaPrior: number;
  longTermDebtRatioCurrent: number;
  longTermDebtRatioPrior: number;
  currentRatioCurrent: number;
  currentRatioPrior: number;
  sharesOutstandingCurrent: number;
  sharesOutstandingPrior: number;
  grossMarginCurrent: number;
  grossMarginPrior: number;
  assetTurnoverCurrent: number;
  assetTurnoverPrior: number;
}

export interface PiotroskiResult {
  score: number;
  signals: PiotroskiSignals;
  qualityTier: 'strong_value' | 'neutral_watch' | 'value_trap_risk';
}

export function calculatePiotroskiFScore(input: PiotroskiInput): PiotroskiResult {
  const signals: PiotroskiSignals = {
    roaPositive: input.roaCurrent > 0,
    cfoPositive: input.operatingCashFlow > 0,
    roaImproving: input.roaCurrent > input.roaPrior,
    accrualQuality: input.operatingCashFlow > input.netIncome,
    leverageDecreasing: input.longTermDebtRatioCurrent <= input.longTermDebtRatioPrior,
    liquidityImproving: input.currentRatioCurrent > input.currentRatioPrior,
    noDilution: input.sharesOutstandingCurrent <= input.sharesOutstandingPrior,
    grossMarginImproving: input.grossMarginCurrent > input.grossMarginPrior,
    assetTurnoverImproving: input.assetTurnoverCurrent > input.assetTurnoverPrior,
  };

  const score = Object.values(signals).filter(Boolean).length;
  const qualityTier =
    score >= 7 ? 'strong_value' : score >= 4 ? 'neutral_watch' : 'value_trap_risk';

  return { score, signals, qualityTier };
}

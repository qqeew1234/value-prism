import type { PiotroskiSignals } from './types';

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

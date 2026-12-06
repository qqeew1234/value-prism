import { describe, expect, it } from 'vitest';
import { calculatePiotroskiFScore } from '@/shared/piotroski';

describe('Piotroski F-Score Calculator', () => {
  it('computes 9/9 strong_value for all positive signals', () => {
    const res = calculatePiotroskiFScore({
      netIncome: 100,
      operatingCashFlow: 140,
      roaCurrent: 0.09,
      roaPrior: 0.07,
      longTermDebtRatioCurrent: 0.22,
      longTermDebtRatioPrior: 0.28,
      currentRatioCurrent: 1.8,
      currentRatioPrior: 1.5,
      sharesOutstandingCurrent: 950,
      sharesOutstandingPrior: 1000,
      grossMarginCurrent: 0.42,
      grossMarginPrior: 0.39,
      assetTurnoverCurrent: 0.88,
      assetTurnoverPrior: 0.81,
    });
    expect(res.score).toBe(9);
    expect(res.qualityTier).toBe('strong_value');
  });

  it('flags value_trap_risk when score <= 3', () => {
    const res = calculatePiotroskiFScore({
      netIncome: -50,
      operatingCashFlow: -10,
      roaCurrent: -0.02,
      roaPrior: 0.03,
      longTermDebtRatioCurrent: 0.55,
      longTermDebtRatioPrior: 0.4,
      currentRatioCurrent: 0.9,
      currentRatioPrior: 1.2,
      sharesOutstandingCurrent: 1200,
      sharesOutstandingPrior: 1000,
      grossMarginCurrent: 0.2,
      grossMarginPrior: 0.25,
      assetTurnoverCurrent: 0.5,
      assetTurnoverPrior: 0.6,
    });
    expect(res.score).toBe(1); // accrualQuality (-10 > -50) only
    expect(res.qualityTier).toBe('value_trap_risk');
  });
});

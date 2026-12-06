import { describe, expect, it } from 'vitest';
import {
  ALLOWED_COUNTRY_CODES,
  ALLOWED_MICS,
  createAllowlistAuditor,
  validateDevelopedEquity,
} from '@/shared/allowlist';

describe('23 Developed Markets & 24 MIC Allowlist Gate', () => {
  it('enforces exact 23 MSCI World countries and 24 MICs', () => {
    expect(ALLOWED_COUNTRY_CODES).toHaveLength(23);
    expect(ALLOWED_MICS).toHaveLength(24);
  });

  it('accepts valid developed-market equities', () => {
    expect(validateDevelopedEquity({ countryCode: 'US', mic: 'XNAS', assetClass: 'EQUITY' }).allowed).toBe(true);
    expect(validateDevelopedEquity({ countryCode: 'JP', mic: 'XTKS', assetClass: 'EQUITY' }).allowed).toBe(true);
    expect(validateDevelopedEquity({ countryCode: 'GB', mic: 'XLON', assetClass: 'EQUITY' }).allowed).toBe(true);
    expect(validateDevelopedEquity({ countryCode: 'AU', mic: 'XASX', assetClass: 'EQUITY' }).allowed).toBe(true);
  });

  it('rejects 100% of emerging-market countries, non-allowlisted MICs, and non-equity instruments', () => {
    const emergingCases = [
      { countryCode: 'CN', mic: 'XSHG', assetClass: 'EQUITY' },
      { countryCode: 'KR', mic: 'XKRX', assetClass: 'EQUITY' },
      { countryCode: 'BR', mic: 'BVMF', assetClass: 'EQUITY' },
      { countryCode: 'IN', mic: 'XNSE', assetClass: 'EQUITY' },
      { countryCode: 'TW', mic: 'XTAI', assetClass: 'EQUITY' },
      { countryCode: 'US', mic: 'XNYS', assetClass: 'CASH' },
      { countryCode: 'GB', mic: 'XLON', assetClass: 'FX_FORWARD' },
    ];

    const auditor = createAllowlistAuditor();
    for (const c of emergingCases) {
      const res = auditor.validate(c);
      expect(res.allowed).toBe(false);
      expect(res.reasons.length).toBeGreaterThan(0);
    }

    const metrics = auditor.snapshot();
    expect(metrics.accepted).toBe(0);
    expect(metrics.rejected).toBe(emergingCases.length);
    expect(metrics.byReason.NON_ALLOWLIST_COUNTRY).toBe(5);
    expect(metrics.byReason.NON_EQUITY_ASSET).toBe(2);
  });
});

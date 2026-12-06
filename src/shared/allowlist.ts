import type { RegionGroup } from './types';

/**
 * Exact MSCI World 23 Developed Markets ISO 3166-1 alpha-2 allowlist.
 * Any security domiciled outside these 23 countries is rejected at ingestion.
 */
export const ALLOWED_COUNTRY_CODES = [
  'US', 'CA',
  'GB', 'FR', 'DE', 'CH', 'NL', 'SE', 'ES', 'IT', 'DK', 'FI', 'BE', 'AT', 'IE', 'NO', 'PT', 'IL',
  'JP', 'AU', 'SG', 'HK', 'NZ',
] as const;

export type AllowedCountryCode = (typeof ALLOWED_COUNTRY_CODES)[number];

/**
 * Exact ISO 10383 Exchange MIC allowlist (24 developed-market venues).
 */
export const ALLOWED_MICS = [
  'XNYS', 'XNAS', 'ARCX', 'BATS',
  'XLON', 'XETR', 'XPAR', 'XSWX',
  'XTKS', 'XTSE', 'XASX', 'XAMS',
  'XMIL', 'XMAD', 'XSTO', 'XCSE',
  'XBRU', 'XHEL', 'XOSL', 'XWBO',
  'XDUB', 'XSES', 'XHKG', 'XNZE',
] as const;

export type AllowedMic = (typeof ALLOWED_MICS)[number];

const COUNTRY_SET = new Set<string>(ALLOWED_COUNTRY_CODES);
const MIC_SET = new Set<string>(ALLOWED_MICS);

export type RejectionReason =
  | 'NON_ALLOWLIST_COUNTRY'
  | 'NON_ALLOWLIST_MIC'
  | 'NON_EQUITY_ASSET';

export interface EquityAllowlistCandidate {
  symbol?: string;
  countryCode: string;
  mic: string;
  assetClass?: string;
}

export interface AllowlistValidationResult {
  allowed: boolean;
  reasons: RejectionReason[];
}

export interface AllowlistAuditMetrics {
  accepted: number;
  rejected: number;
  byReason: Record<RejectionReason, number>;
}

export function createAllowlistAuditor() {
  const metrics: AllowlistAuditMetrics = {
    accepted: 0,
    rejected: 0,
    byReason: {
      NON_ALLOWLIST_COUNTRY: 0,
      NON_ALLOWLIST_MIC: 0,
      NON_EQUITY_ASSET: 0,
    },
  };

  function validate(candidate: EquityAllowlistCandidate): AllowlistValidationResult {
    const result = validateDevelopedEquity(candidate);
    if (result.allowed) {
      metrics.accepted += 1;
    } else {
      metrics.rejected += 1;
      for (const reason of result.reasons) {
        metrics.byReason[reason] += 1;
      }
    }
    return result;
  }

  function snapshot(): AllowlistAuditMetrics {
    return {
      accepted: metrics.accepted,
      rejected: metrics.rejected,
      byReason: { ...metrics.byReason },
    };
  }

  return { validate, snapshot };
}

export function isAllowedCountry(countryCode: string): countryCode is AllowedCountryCode {
  return COUNTRY_SET.has(countryCode.trim().toUpperCase());
}

export function isAllowedMic(mic: string): mic is AllowedMic {
  return MIC_SET.has(mic.trim().toUpperCase());
}

export function validateDevelopedEquity(
  candidate: EquityAllowlistCandidate,
): AllowlistValidationResult {
  const reasons: RejectionReason[] = [];
  const country = candidate.countryCode.trim().toUpperCase();
  const mic = candidate.mic.trim().toUpperCase();
  const assetClass = (candidate.assetClass ?? 'EQUITY').trim().toUpperCase();

  if (!COUNTRY_SET.has(country)) {
    reasons.push('NON_ALLOWLIST_COUNTRY');
  }
  if (!MIC_SET.has(mic)) {
    reasons.push('NON_ALLOWLIST_MIC');
  }
  if (assetClass !== 'EQUITY' && assetClass !== 'COMMON_STOCK' && assetClass !== 'ADR') {
    reasons.push('NON_EQUITY_ASSET');
  }

  return {
    allowed: reasons.length === 0,
    reasons,
  };
}

export function getRegionForCountry(countryCode: string): RegionGroup {
  const code = countryCode.trim().toUpperCase();
  if (code === 'US' || code === 'CA') return 'North America';
  if (code === 'JP' || code === 'AU' || code === 'SG' || code === 'HK' || code === 'NZ') {
    return 'Asia-Pacific';
  }
  return 'Western Europe';
}

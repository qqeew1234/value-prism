import { assertAllowedGeminiModel } from './model-policy';
import type { AiProvenance } from './types';

export const PUBLISHER_EXCLUSION_DISCLAIMER =
  "Impersonal financial research for informational purposes only under the U.S. Investment Advisers Act Publisher's Exclusion. Not individualized investment advice or a recommendation to buy or sell any security.";

export const UNIVERSE_ATTRIBUTION_NOTICE =
  'Public ETF Holdings Aggregated Universe (7 Developed-Market Value ETFs: IWVL, XDEV, EFV, VLUE, VTV, DFIV, AVDV). Not a proprietary index redistribution.';

export const TRADINGVIEW_ATTRIBUTION_URL = 'https://www.tradingview.com/';

export const MAX_EU_DSM_SNIPPET_CHARS = 240;

const PERSONALIZED_DIRECTIVE_PATTERNS: RegExp[] = [
  /\byou should (buy|sell|short|hold|invest in|accumulate|dump)\b/gi,
  /\bi recommend (buying|selling|holding|purchasing)\b/gi,
  /\b(buy|sell) your shares\b/gi,
  /\bstrong (buy|sell) recommendation for you\b/gi,
  /(매수하세요|매도하세요|지금 매수|지금 매도|매수를 권고|매도를 권고)/g,
];

export interface ImpersonalGuardResult {
  text: string;
  wasSanitized: boolean;
  matchedPatterns: number;
}

/**
 * SEC Investment Advisers Act Publisher's Exclusion output guard.
 * Rewrites accidental personalized buy/sell directives into impersonal analytical language.
 */
export function enforceImpersonalOutput(rawText: string): ImpersonalGuardResult {
  let text = rawText;
  let matchedPatterns = 0;

  for (const pattern of PERSONALIZED_DIRECTIVE_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) {
      matchedPatterns += matches.length;
      text = text.replace(
        pattern,
        '[impersonal research note: evaluate valuation and fundamental catalysts independently]',
      );
    }
  }

  return {
    text,
    wasSanitized: matchedPatterns > 0,
    matchedPatterns,
  };
}

/**
 * EU AI Act Art. 50 machine-readable provenance builder.
 */
export function buildAiProvenance(
  modelId: string,
  sourceUrls: string[],
  generatedAt: string = new Date().toISOString(),
): AiProvenance {
  const verifiedModel = assertAllowedGeminiModel(modelId);
  const cleanUrls = Array.from(
    new Set(sourceUrls.filter((u) => /^https?:\/\//i.test(u.trim()))),
  );
  return {
    aiGenerated: true,
    modelId: verifiedModel,
    generatedAt,
    sourceUrls: cleanUrls,
    regulation: 'EU_AI_ACT_ART_50',
    disclosureLabel: `AI-Generated · ${verifiedModel}`,
  };
}

export interface EuDsmArticleInput {
  title: string;
  shortSnippet: string;
  canonicalUrl: string;
  sourceDomain: string;
  language: string;
  publishedAt: string;
  fullBody?: unknown;
  body?: unknown;
}

export interface SanitizedEuDsmArticle {
  title: string;
  shortSnippet: string;
  canonicalUrl: string;
  sourceDomain: string;
  language: string;
  publishedAt: string;
}

/**
 * EU DSM Directive Art. 15 press publisher compliance guard.
 * Rejects full-body article storage and enforces <= 240-char very short extracts + canonical outbound link.
 */
export function enforceEuDsmSnippet(input: EuDsmArticleInput): SanitizedEuDsmArticle {
  if (input.fullBody !== undefined || input.body !== undefined) {
    throw new Error(
      'EU DSM Art. 15 violation: full third-party article bodies must never be stored or republished.',
    );
  }
  if (!/^https?:\/\//i.test(input.canonicalUrl.trim())) {
    throw new Error(`Invalid canonical outbound URL: ${input.canonicalUrl}`);
  }

  const trimmedSnippet = input.shortSnippet.trim().replace(/\s+/g, ' ');
  const shortSnippet =
    trimmedSnippet.length > MAX_EU_DSM_SNIPPET_CHARS
      ? `${trimmedSnippet.slice(0, MAX_EU_DSM_SNIPPET_CHARS - 1).trimEnd()}…`
      : trimmedSnippet;

  return {
    title: input.title.trim(),
    shortSnippet,
    canonicalUrl: input.canonicalUrl.trim(),
    sourceDomain: input.sourceDomain.trim().toLowerCase(),
    language: input.language.trim().toLowerCase(),
    publishedAt: input.publishedAt,
  };
}

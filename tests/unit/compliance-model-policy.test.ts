import { describe, expect, it } from 'vitest';
import {
  buildAiProvenance,
  enforceEuDsmSnippet,
  enforceImpersonalOutput,
  MAX_EU_DSM_SNIPPET_CHARS,
} from '@/shared/compliance';
import { assertAllowedGeminiModel } from '@/shared/model-policy';

describe('Compliance & Gemini Model Policy Guards', () => {
  it('allows only the free-tier model set and rejects deprecated / carbon models', () => {
    expect(assertAllowedGeminiModel('gemini-decision-1')).toBe('gemini-decision-1');
    expect(assertAllowedGeminiModel('gemini-3.5-flash-lite')).toBe('gemini-3.5-flash-lite');
    expect(assertAllowedGeminiModel('gemini-4-hydrogen')).toBe('gemini-4-hydrogen');
    expect(assertAllowedGeminiModel('gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(assertAllowedGeminiModel('gemini-3.6-flash')).toBe('gemini-3.6-flash');
    expect(assertAllowedGeminiModel('gemini-embedding-2')).toBe('gemini-embedding-2');

    expect(() => assertAllowedGeminiModel('gemini-2.5-flash')).toThrow();
    expect(() => assertAllowedGeminiModel('gemini-2.0-pro')).toThrow();
    expect(() => assertAllowedGeminiModel('gemini-4-carbon')).toThrow();
  });

  it('sanitizes personalized buy/sell directives under SEC Publisher Exclusion', () => {
    const res = enforceImpersonalOutput('Based on P/E, you should buy Shell now and sell your shares in BASF.');
    expect(res.wasSanitized).toBe(true);
    expect(res.matchedPatterns).toBe(2);
    expect(res.text.toLowerCase()).not.toContain('you should buy');
    expect(res.text.toLowerCase()).not.toContain('sell your shares');
  });

  it('builds EU AI Act Art. 50 provenance metadata', () => {
    const prov = buildAiProvenance('gemini-4-hydrogen', ['https://www.sec.gov/edgar/']);
    expect(prov.aiGenerated).toBe(true);
    expect(prov.regulation).toBe('EU_AI_ACT_ART_50');
    expect(prov.modelId).toBe('gemini-4-hydrogen');
  });

  it('enforces EU DSM Art. 15 by rejecting full article bodies and truncating snippets to <= 240 chars', () => {
    expect(() =>
      enforceEuDsmSnippet({
        title: 'Test',
        shortSnippet: 'Short',
        canonicalUrl: 'https://example.com/news',
        sourceDomain: 'example.com',
        language: 'en',
        publishedAt: '2026-12-05T00:00:00Z',
        fullBody: 'Full copyrighted article body...',
      }),
    ).toThrow(/EU DSM Art\. 15/);

    const sanitized = enforceEuDsmSnippet({
      title: 'Long snippet test',
      shortSnippet: 'A'.repeat(400),
      canonicalUrl: 'https://example.com/news',
      sourceDomain: 'example.com',
      language: 'en',
      publishedAt: '2026-12-05T00:00:00Z',
    });
    expect(sanitized.shortSnippet.length).toBeLessThanOrEqual(MAX_EU_DSM_SNIPPET_CHARS);
  });
});

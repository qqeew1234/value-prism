import { describe, expect, it, vi } from 'vitest';
import { InMemoryCacheStore } from '@/worker/lib/cache';
import { evaluateNewsMateriality } from '@/worker/services/gemini/gate';
import { buildTriageBatchJsonl, triageNewsItem } from '@/worker/services/gemini/triage';
import { clusterNewsEvents, cosineSimilarity } from '@/worker/services/gemini/embeddings';
import {
  buildCopilotRequestPayload,
  checkAndIncrementGroundingQuota,
  ensureMinimumCacheablePrefix,
  executeCopilotToolCall,
  streamCopilotResponse,
} from '@/worker/services/gemini/copilot';
import { createGeminiClients, getGeminiMode, isGeminiEnabled } from '@/worker/services/gemini/client';
import { GeminiBatchOrchestrator } from '@/worker/services/gemini/batchWorker';
import { SEED_SECURITIES, SEED_VALUE_TRAP_REPORTS } from '@/worker/db/seedData';
import type { GeminiClients } from '@/worker/services/gemini/client';

describe('Google Gemini 5-Tier Intelligence Pipeline', () => {
  it('routes news through gemini-decision-1 v1beta Decisions API with 0 output tokens', async () => {
    const mockClients = {
      isLive: true,
      v1: {} as GeminiClients['v1'],
      v1beta: {
        decisions: {
          create: vi.fn().mockResolvedValue({
            answers: {
              is_fundamental_catalyst: { type: 'noul', noul: 0.92, confidence: 0.95 },
              catalyst_priority: { type: 'choice', choice: 'high' },
            },
          }),
        },
      } as unknown as GeminiClients['v1beta'],
    };

    const res = await evaluateNewsMateriality('Shell launches $3.5B buyback', mockClients);
    expect(res.modelId).toBe('gemini-decision-1');
    expect(res.isFundamentalCatalyst).toBe(true);
    expect(res.outputTokensUsed).toBe(0);
  });

  it('builds Batch JSONL for gemini-3.5-flash-lite and validates flattened Zod triage output', async () => {
    const jsonl = buildTriageBatchJsonl([
      {
        id: 'n1',
        headline: 'トヨタ自動車、自己株券買付状況報告書を提出',
        shortSnippet: '11月度の自己株式取得実績を公表',
        language: 'ja',
        canonicalUrl: 'https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?7203',
      },
    ]);
    expect(jsonl).toContain('gemini-3.5-flash-lite');
    expect(jsonl).toContain('application/json');

    const res = await triageNewsItem(
      {
        id: 'n1',
        headline: 'Toyota monthly share buyback disclosure',
        shortSnippet: 'EDINET 220 buyback report',
        language: 'ja',
        canonicalUrl: 'https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?7203',
      },
      null,
    );
    expect(res.triage.catalystType).toBe('buyback');
    expect(res.provenance.regulation).toBe('EU_AI_ACT_ART_50');
    expect(res.provenance.modelId).toBe('gemini-3.5-flash-lite');
  });

  it('clusters duplicate articles within 48h when cosine similarity >= 0.86', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1, 5);
    const baseMs = Date.parse('2026-12-05T00:00:00Z');
    const clusters = clusterNewsEvents([
      { id: 'a1', publishedAtMs: baseMs, embedding: [0.99, 0.1, 0] },
      { id: 'a2', publishedAtMs: baseMs + 3600_000, embedding: [0.98, 0.12, 0] }, // duplicate within 48h
      { id: 'a3', publishedAtMs: baseMs + 72 * 3600_000, embedding: [0.99, 0.1, 0] }, // outside 48h window
    ]);
    expect(clusters).toHaveLength(2);
    expect(clusters[0].memberIds).toEqual(['a1', 'a2']);
  });

  it('orders static prefix strictly before volatile turn block for 95% implicit caching', () => {
    const sec = SEED_SECURITIES[0];
    const payload = buildCopilotRequestPayload({
      query: 'Summarize HBM4 margin impact',
      mode: 'standard',
      groundingEnabled: false,
      context: { security: sec },
      asOfUtc: '2026-12-06T12:00:00Z',
    });

    const staticIdx = payload.combinedInput.indexOf('=== STATIC_SECURITY_CONTEXT_BUNDLE ===');
    const volatileIdx = payload.combinedInput.indexOf('=== VOLATILE_TURN_BLOCK ===');
    expect(staticIdx).toBe(0);
    expect(volatileIdx).toBeGreaterThan(staticIdx);
    expect(payload.model).toBe('gemini-4-hydrogen');
    expect(payload.generation_config.thinking_level).toBe('low');
  });

  it('enforces monthly 4,800 Google Search Grounding circuit breaker and streams compliant Copilot response', async () => {
    const cache = new InMemoryCacheStore();
    const ym = new Date().toISOString().slice(0, 7);
    await cache.put(`gemini:grounding:${ym}`, '4800');

    const blocked = await checkAndIncrementGroundingQuota(cache, true, 4800, 1400);
    expect(blocked.allowed).toBe(false);
    expect(blocked.monthlyUsed).toBe(4800);

    const freshCache = new InMemoryCacheStore();
    const events: Array<{ type: string; data: Record<string, unknown> }> = [];
    for await (const ev of streamCopilotResponse({
      query: 'Is Shell a value trap?',
      mode: 'standard',
      enableGrounding: true,
      geminiEnabled: true,
      context: {
        security: SEED_SECURITIES.find((s) => s.id === 'sec-shel'),
        valueTrapReport: SEED_VALUE_TRAP_REPORTS.find((r) => r.securityId === 'sec-shel'),
      },
      clients: null,
      cache: freshCache,
    })) {
      events.push(ev);
    }

    expect(events[0].type).toBe('meta');
    expect(events[0].data.groundingActive).toBe(true);
    expect(events.some((e) => e.type === 'delta')).toBe(true);
    expect(events[events.length - 1].type).toBe('done');
  });

  it('enforces GEMINI_ENABLED=false kill-switch, >=4096-token cache prefix, tool executor & Batch dry-run', async () => {
    expect(isGeminiEnabled({ GEMINI_ENABLED: 'false' })).toBe(false);
    expect(getGeminiMode({ GEMINI_ENABLED: 'false', GEMINI_API_KEY: 'dummy-key' })).toBe('disabled');
    expect(createGeminiClients('dummy-key', false)).toBeNull();

    const padded = ensureMinimumCacheablePrefix('SHORT_PREFIX');
    expect(padded.length).toBeGreaterThanOrEqual(16400);

    const sec = SEED_SECURITIES[0];
    const toolRes = executeCopilotToolCall('getSecurityFundamentals', {}, { security: sec });
    expect(toolRes.shareClassFigi).toBe(sec.shareClassFigi);

    const batch = new GeminiBatchOrchestrator(false, 'dummy-key');
    const sub = await batch.submitTriageBatch([
      { id: 'b1', headline: 'Shell buyback', shortSnippet: 'Buyback', language: 'en', canonicalUrl: 'https://example.com/1' },
    ]);
    expect(sub.status).toBe('disabled_dry_run');
  });
});

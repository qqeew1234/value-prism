import { z } from 'zod';
import { buildAiProvenance } from '@/shared/compliance';
import { ADVANCED_MODEL_CHAIN, SIMPLE_MODEL } from '@/shared/model-policy';
import type { Security, ValueTrapReport } from '@/shared/types';
import type { CacheStore } from '@/worker/lib/cache';
import { validateModel, withDeadline, withModelCascade, type GeminiClients } from './client';

export const ValueTrapOutputSchema = z.object({
  thesisStatus: z.enum(['strengthening', 'intact', 'watch_caution', 'value_trap_risk']),
  bullCaseSummary: z.string().describe('Concise impersonal bull case grounded in valuation & cash flow'),
  bearCaseAndTrapRisks: z.array(z.string()).max(4),
  capitalAllocationScore: z.enum(['strong', 'moderate', 'weak']),
  keyCatalystsNext12m: z.array(z.string()).max(4),
  missingContextFlags: z.array(z.string()).describe('Explicitly flag any missing financial or filing data instead of guessing'),
  citations: z.array(
    z.object({
      label: z.string(),
      sourceUrl: z.string(),
      asOfDate: z.string(),
    }),
  ),
});

// Zod v4 native JSON Schema conversion (see triage.ts for rationale).
const { $schema: _valueTrapSchemaDialect, ...VALUE_TRAP_JSON_SCHEMA } = z.toJSONSchema(ValueTrapOutputSchema);

/**
 * Tier 2: Value Thesis vs. Value Trap Diagnostic Analyst.
 * Advanced task: cascades hydrogen -> 3.8 Flash -> 3.6 Flash -> 3.5 Flash Lite
 * as daily (RPD) quotas are spent, then degrades to the deterministic report.
 */
export async function analyzeValueTrap(
  security: Security,
  recentFilingUrls: string[],
  clients: GeminiClients | null,
  cache?: CacheStore | null,
): Promise<ValueTrapReport> {
  const now = new Date().toISOString();

  if (clients) {
    try {
      const prompt = [
        `Analyze ${security.name} (${security.shareClassFigi}, ${security.countryCode}, ${security.gicsSector}) for Value Thesis vs. Value Trap risk.`,
        `Metrics: Fwd P/E=${security.fwdPe}x, P/B=${security.pbRatio}x, EV/CFO=${security.evToCfo}x, FCF Yield=${security.fcfYieldPct}%, Shareholder Yield=${security.shareholderYieldPct}%, Piotroski F-Score=${security.piotroskiFScore}/9, ETF Overlap=${security.etfOverlapCount}/7.`,
        'Rules: Strictly impersonal analytical research (SEC Publisher Exclusion). Surface data gaps in missingContextFlags rather than fabricating facts.',
      ].join('\n');

      const { result: interaction, modelUsed } = await withDeadline(
        withModelCascade(
          ADVANCED_MODEL_CHAIN.map((m) => validateModel(m)),
          async (m) =>
            clients.v1.interactions.create({
              model: m,
              input: prompt,
              generation_config: { thinking_level: 'low' },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: VALUE_TRAP_JSON_SCHEMA as Record<string, unknown>,
              },
            }),
          { cache },
        ),
        90_000,
        'ValueTrap analysis',
      );

      const parsed = ValueTrapOutputSchema.parse(JSON.parse(interaction.output_text ?? '{}'));
      const urls = Array.from(new Set([...recentFilingUrls, ...parsed.citations.map((c) => c.sourceUrl)]));
      return {
        id: `vtr-${security.id}-${Date.now()}`,
        securityId: security.id,
        ...parsed,
        aiProvenance: buildAiProvenance(modelUsed, urls, now),
        generatedAt: now,
      };
    } catch {
      // Every model in the chain exhausted/unavailable, or unparsable output:
      // deterministic diagnostic below.
    }
  }

  const thesisStatus =
    security.piotroskiFScore >= 8
      ? 'strengthening'
      : security.piotroskiFScore >= 6
        ? 'intact'
        : security.piotroskiFScore >= 5
          ? 'watch_caution'
          : 'value_trap_risk';

  return {
    id: `vtr-${security.id}`,
    securityId: security.id,
    thesisStatus,
    bullCaseSummary: `${security.name} trades at ${security.fwdPe}x Fwd P/E and ${security.pbRatio}x P/B with ${security.shareholderYieldPct}% shareholder yield across ${security.etfOverlapCount} anchor developed value ETFs.`,
    bearCaseAndTrapRisks: [
      security.piotroskiFScore < 6
        ? `Piotroski F-Score (${security.piotroskiFScore}/9) signals balance-sheet or margin headwinds requiring caution.`
        : 'Cyclical margin sensitivity and regional macro FX swings remain key watchpoints.',
    ],
    capitalAllocationScore: security.shareholderYieldPct >= 5 ? 'strong' : security.shareholderYieldPct >= 2.5 ? 'moderate' : 'weak',
    keyCatalystsNext12m: ['Capital return execution (buybacks/dividends)', 'Semi-annual MSCI Enhanced Value review'],
    missingContextFlags: security.gicsSector === 'Financials' ? ['GICS Financials (40): EV/CFO excluded by MSCI methodology'] : [],
    citations: recentFilingUrls.map((url) => ({
      label: 'Primary Regulatory Source',
      sourceUrl: url,
      asOfDate: now.slice(0, 10),
    })),
    aiProvenance: buildAiProvenance(SIMPLE_MODEL, recentFilingUrls, now),
    generatedAt: now,
  };
}

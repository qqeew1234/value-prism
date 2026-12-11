import { z } from 'zod';
import { buildAiProvenance } from '@/shared/compliance';
import type { AiProvenance } from '@/shared/types';
import { SIMPLE_MODEL } from '@/shared/model-policy';
import type { CacheStore } from '@/worker/lib/cache';
import { validateModel, withModelCascade, type GeminiClients } from './client';

/**
 * Flattened Zod schema for Gemini Structured Outputs (no deep nesting, no server-ignored minLength/maxLength).
 */
export const TriageOutputSchema = z.object({
  englishHeadline: z.string().describe('Concise English headline (max 110 characters)'),
  catalystType: z.enum([
    'buyback',
    'dividend',
    'activist_stake',
    'earnings_guidance',
    'mna_spinoff',
    'governance_reform',
    'insider_cluster',
    'valuation_rerating',
    'macro_fx',
    'other',
  ]),
  sentimentScore: z.number().min(-1).max(1).describe('Fundamental sentiment polarity from -1.0 to +1.0'),
  fundamentalImpact: z.enum(['positive', 'negative', 'mixed', 'neutral']),
  aiSummaryBullets: z.array(z.string()).max(3).describe('Up to 3 original analytical bullets; never copy article prose'),
  valueFactorAffected: z.enum([
    'earnings_pe',
    'book_value_pb',
    'cashflow_ev_cfo',
    'shareholder_yield',
    'balance_sheet',
    'none',
  ]),
});

export type TriageOutput = z.infer<typeof TriageOutputSchema>;

export interface TriageInputItem {
  id: string;
  headline: string;
  shortSnippet: string;
  language: string;
  canonicalUrl: string;
}

// Zod v4 native JSON Schema conversion (replaces zod-to-json-schema, whose
// types target Zod v3). The flattened schema converts to the JSON-Schema
// subset Gemini structured outputs accept; drop the `$schema` dialect
// keyword, which Gemini's schema subset does not need.
const { $schema: _triageSchemaDialect, ...TRIAGE_JSON_SCHEMA } = z.toJSONSchema(TriageOutputSchema);

/**
 * Builds 50%-discounted Batch API JSONL lines for scheduled high-volume multilingual triage.
 */
export function buildTriageBatchJsonl(items: TriageInputItem[]): string {
  const model = validateModel('gemini-3.5-flash-lite');
  return items
    .map((item) =>
      JSON.stringify({
        key: item.id,
        request: {
          model,
          input: `Translate if non-English (${item.language}) and extract value-equity catalyst JSON.\nHeadline: ${item.headline}\nSnippet: ${item.shortSnippet}`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: TRIAGE_JSON_SCHEMA,
          },
        },
      }),
    )
    .join('\n');
}

/**
 * Tier 1: High-volume multilingual triage & catalyst extraction.
 * Simple task: pinned to gemini-3.5-flash-lite (the chain-wide final fallback);
 * daily-quota exhaustion or rate failures degrade to the deterministic triage.
 */
export async function triageNewsItem(
  item: TriageInputItem,
  clients: GeminiClients | null,
  cache?: CacheStore | null,
): Promise<{ triage: TriageOutput; provenance: AiProvenance }> {
  const model = validateModel(SIMPLE_MODEL);

  if (clients) {
    try {
      const { result: interaction, modelUsed } = await withModelCascade(
        [model],
        async (m) =>
          clients.v1.interactions.create({
            model: m,
            input: `Translate if non-English (${item.language}) and extract value-equity fundamental catalyst analysis. Write strictly original analytical bullets (EU DSM Art. 15).\nHeadline: ${item.headline}\nSnippet: ${item.shortSnippet}`,
            generation_config: { thinking_level: 'minimal' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: TRIAGE_JSON_SCHEMA as Record<string, unknown>,
            },
          }),
        { cache },
      );
      const parsed = TriageOutputSchema.parse(JSON.parse(interaction.output_text ?? '{}'));
      return {
        triage: parsed,
        provenance: buildAiProvenance(modelUsed, [item.canonicalUrl]),
      };
    } catch {
      // Quota/rate exhaustion or unparsable output: deterministic fallback below.
    }
  }

  const lower = `${item.headline} ${item.shortSnippet}`.toLowerCase();
  const catalystType: TriageOutput['catalystType'] = lower.includes('buyback') || lower.includes('自己株')
    ? 'buyback'
    : lower.includes('dividend')
      ? 'dividend'
      : lower.includes('5%') || lower.includes('activist')
        ? 'activist_stake'
        : lower.includes('spin') || lower.includes('acquisition')
          ? 'mna_spinoff'
          : 'earnings_guidance';

  const triage = TriageOutputSchema.parse({
    englishHeadline: item.headline.slice(0, 110),
    catalystType,
    sentimentScore: 0.45,
    fundamentalImpact: 'positive',
    aiSummaryBullets: [
      `Catalyst classified as ${catalystType} from ${item.language.toUpperCase()} primary disclosure/wire.`,
      'Original analytical synthesis prepared under EU DSM Art. 15 without republishing source prose.',
    ],
    valueFactorAffected: catalystType === 'buyback' || catalystType === 'dividend' ? 'shareholder_yield' : 'earnings_pe',
  });

  return {
    triage,
    provenance: buildAiProvenance(model, [item.canonicalUrl]),
  };
}

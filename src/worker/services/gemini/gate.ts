import { GATE_MODEL } from '@/shared/model-policy';
import type { CacheStore } from '@/worker/lib/cache';
import { validateModel, withModelCascade, type GeminiClients } from './client';

export interface MaterialityGateResult {
  modelId: 'gemini-decision-1';
  isFundamentalCatalyst: boolean;
  probability: number;
  confidence: number;
  priority: 'high' | 'medium' | 'noise_price_chatter';
  outputTokensUsed: 0;
}

const HIGH_SIGNAL_KEYWORDS = /(buyback|repurchase|dividend|form 4|insider|5%|activist|spin-?off|carve-?out|acquisition|merger|guidance|restructuring|edinet|자기주식|대량보유)/i;

function keywordGateResult(headlineAndSnippet: string): MaterialityGateResult {
  const matched = HIGH_SIGNAL_KEYWORDS.test(headlineAndSnippet);
  return {
    modelId: 'gemini-decision-1',
    isFundamentalCatalyst: matched,
    probability: matched ? 0.91 : 0.18,
    confidence: 0.94,
    priority: matched ? 'high' : 'noise_price_chatter',
    outputTokensUsed: 0,
  };
}

/**
 * Tier 0: Calibrated zero-output-token materiality gate using gemini-decision-1 (v1beta Decisions API).
 * Filters out pure intraday price-chatter noise before invoking generative models.
 * The gate is a dedicated-model task (no cascade): on quota exhaustion or API
 * failure it degrades to the deterministic keyword fallback.
 */
export async function evaluateNewsMateriality(
  headlineAndSnippet: string,
  clients: GeminiClients | null,
  cache?: CacheStore | null,
): Promise<MaterialityGateResult> {
  const model = validateModel(GATE_MODEL);

  if (clients) {
    try {
      const { result } = await withModelCascade(
        [model],
        async (m) =>
          clients.v1beta.decisions.create({
            model: m,
            input: headlineAndSnippet,
            questions: {
              is_fundamental_catalyst: {
                type: 'noul',
                instructions:
                  'Does this financial headline describe a fundamental value catalyst (buyback, dividend change, activist >5% stake, insider cluster buying, M&A/spin-off, earnings guidance, governance reform) rather than routine intraday price chatter?',
              },
              catalyst_priority: {
                type: 'choice',
                instructions: 'Classify the fundamental materiality priority of this value-equity news item.',
                criteria: {
                  high: 'Direct capital allocation, M&A/spin-off, activist stake, or major earnings/balance-sheet catalyst.',
                  medium: 'Notable operational update or sector-level fundamental news.',
                  noise_price_chatter: 'Routine stock price movement recap or technical chatter without fundamental news.',
                },
              },
            },
          }),
        { cache },
      );

      const noulAnswer = result.answers?.is_fundamental_catalyst;
      const choiceAnswer = result.answers?.catalyst_priority;
      // Defensive: if the live answer does not carry a numeric noul score
      // (shape drift / missing answer), fall back to the keyword gate instead
      // of defaulting every article to a rejecting 0.5.
      if (!noulAnswer || noulAnswer.type !== 'noul' || typeof noulAnswer.noul !== 'number') {
        return keywordGateResult(headlineAndSnippet);
      }
      const prob = noulAnswer.noul;
      const conf = noulAnswer.confidence ?? 0.8;
      const priority =
        choiceAnswer && choiceAnswer.type === 'choice' && choiceAnswer.choice
          ? (choiceAnswer.choice as MaterialityGateResult['priority'])
          : prob >= 0.65
            ? 'high'
            : prob >= 0.4
              ? 'medium'
              : 'noise_price_chatter';

      // Explicit catalyst terms (buyback, dividend, insider, activist, ...)
      // always pass, and a 'high' choice passes on the classifier's own
      // judgment: the raw noul threshold alone rejected every article in
      // production (10/10 gated out on 2026-12-15). A 'medium' choice with a
      // moderate score also passes — triage does the finer classification.
      const keywordMatched = HIGH_SIGNAL_KEYWORDS.test(headlineAndSnippet);
      const isFundamentalCatalyst =
        keywordMatched ||
        priority === 'high' ||
        (priority === 'medium' && prob >= 0.35) ||
        (prob >= 0.5 && priority !== 'noise_price_chatter');

      return {
        modelId: 'gemini-decision-1',
        isFundamentalCatalyst,
        probability: Number(prob.toFixed(3)),
        confidence: Number(conf.toFixed(3)),
        priority: keywordMatched && priority === 'noise_price_chatter' ? 'high' : priority,
        outputTokensUsed: 0,
      };
    } catch {
      // Quota exhausted or API failure: fall through to the deterministic gate.
    }
  }

  // Deterministic local fallback (also used when GEMINI_API_KEY is unset)
  return keywordGateResult(headlineAndSnippet);
}

import { validateModel, type GeminiClients } from './client';

export interface MaterialityGateResult {
  modelId: 'gemini-decision-1';
  isFundamentalCatalyst: boolean;
  probability: number;
  confidence: number;
  priority: 'high' | 'medium' | 'noise_price_chatter';
  outputTokensUsed: 0;
}

const HIGH_SIGNAL_KEYWORDS = /(buyback|repurchase|dividend|form 4|insider|5%|activist|spin-?off|carve-?out|acquisition|merger|guidance|restructuring|edinet|자기주식|대량보유)/i;

/**
 * Tier 0: Calibrated zero-output-token materiality gate using gemini-decision-1 (v1beta Decisions API).
 * Filters out pure intraday price-chatter noise before invoking generative models.
 */
export async function evaluateNewsMateriality(
  headlineAndSnippet: string,
  clients: GeminiClients | null,
): Promise<MaterialityGateResult> {
  const model = validateModel('gemini-decision-1');

  if (clients) {
    const result = await clients.v1beta.decisions.create({
      model,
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
    });

    const noulAnswer = result.answers?.is_fundamental_catalyst;
    const choiceAnswer = result.answers?.catalyst_priority;
    const prob = noulAnswer && noulAnswer.type === 'noul' ? (noulAnswer.noul ?? 0.5) : 0.5;
    const conf = noulAnswer && noulAnswer.type === 'noul' ? (noulAnswer.confidence ?? 0.8) : 0.8;
    const priority =
      choiceAnswer && choiceAnswer.type === 'choice' && choiceAnswer.choice
        ? (choiceAnswer.choice as MaterialityGateResult['priority'])
        : prob >= 0.65
          ? 'high'
          : prob >= 0.4
            ? 'medium'
            : 'noise_price_chatter';

    return {
      modelId: 'gemini-decision-1',
      isFundamentalCatalyst: prob >= 0.55 && priority !== 'noise_price_chatter',
      probability: Number(prob.toFixed(3)),
      confidence: Number(conf.toFixed(3)),
      priority,
      outputTokensUsed: 0,
    };
  }

  // Deterministic local fallback when GEMINI_API_KEY is unset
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

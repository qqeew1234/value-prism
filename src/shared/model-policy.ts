/**
 * Official Dec 2026 Google Gemini Model Policy for Value Prism.
 * Blocks deprecated models (gemini-2.5-*, gemini-2.0-*, gemini-1.5-*)
 * and gemini-3.8-flash (scheduled 2x price increase on Jan 1, 2027).
 */
export const ALLOWED_GEMINI_MODELS = [
  'gemini-decision-1',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-embedding-2',
] as const;

export type AllowedGeminiModel = (typeof ALLOWED_GEMINI_MODELS)[number];

const ALLOWED_MODEL_SET = new Set<string>(ALLOWED_GEMINI_MODELS);

export function isAllowedGeminiModel(modelId: string): modelId is AllowedGeminiModel {
  return ALLOWED_MODEL_SET.has(modelId);
}

export function assertAllowedGeminiModel(modelId: string): AllowedGeminiModel {
  if (!ALLOWED_MODEL_SET.has(modelId)) {
    throw new Error(
      `Disallowed Gemini model ID "${modelId}". Allowed Dec 2026 models: ${ALLOWED_GEMINI_MODELS.join(', ')}`,
    );
  }
  return modelId as AllowedGeminiModel;
}

import { GoogleGenAI } from '@google/genai';
import { assertAllowedGeminiModel, type AllowedGeminiModel } from '@/shared/model-policy';

export interface GeminiClients {
  v1: GoogleGenAI;
  v1beta: GoogleGenAI;
  isLive: boolean;
}

/**
 * Creates official @google/genai v3.5+ clients for both v1 (Interactions/Models)
 * and v1beta (Decisions API for gemini-decision-1).
 */
export function createGeminiClients(apiKey?: string): GeminiClients | null {
  if (!apiKey || !apiKey.trim()) return null;
  return {
    v1: new GoogleGenAI({ apiKey: apiKey.trim() }),
    v1beta: new GoogleGenAI({ apiKey: apiKey.trim(), apiVersion: 'v1beta' }),
    isLive: true,
  };
}

export function validateModel<T extends AllowedGeminiModel>(modelId: T): T {
  assertAllowedGeminiModel(modelId);
  return modelId;
}

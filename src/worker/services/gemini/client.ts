import { GoogleGenAI } from '@google/genai';
import { assertAllowedGeminiModel, type AllowedGeminiModel } from '@/shared/model-policy';

export interface GeminiClients {
  v1: GoogleGenAI;
  v1beta: GoogleGenAI;
  isLive: boolean;
}

export type GeminiRuntimeMode = 'disabled' | 'live-api' | 'deterministic-fallback';

/**
 * Explicit operator kill-switch: Gemini API outbound execution is DISABLED by default
 * unless GEMINI_ENABLED is explicitly set to "true".
 */
export function isGeminiEnabled(env?: { GEMINI_ENABLED?: string }): boolean {
  return env?.GEMINI_ENABLED?.trim().toLowerCase() === 'true';
}

export function getGeminiMode(env?: { GEMINI_ENABLED?: string; GEMINI_API_KEY?: string }): GeminiRuntimeMode {
  if (!isGeminiEnabled(env)) return 'disabled';
  return env?.GEMINI_API_KEY?.trim() ? 'live-api' : 'deterministic-fallback';
}

/**
 * Creates official @google/genai v3.5+ clients for both v1 (Interactions/Models)
 * and v1beta (Decisions API for gemini-decision-1).
 * Always returns null when enabled !== true, guaranteeing zero outbound Gemini API calls.
 */
export function createGeminiClients(apiKey?: string, enabled = false): GeminiClients | null {
  if (!enabled) return null;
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

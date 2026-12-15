/**
 * Cloudflare Worker bindings & runtime environment variables for Value Prism.
 *
 * Only variables the live request path reads belong here. Batch/provider keys
 * (Gemini, Twelve Data, Marketaux, EDINET, SEC EDGAR, …) deliberately do NOT:
 * the daily pipeline runs in GitHub Actions (scripts/run-sync-direct.ts) with
 * GitHub Secrets and writes D1/KV directly, so no provider secret is stored
 * on this Worker. GEMINI_ENABLED is kept as a plain (non-secret) runtime flag
 * describing whether AI-generated content is being published by the batch.
 */
export interface Env {
  DB?: D1Database;
  VALUE_PRISM_KV?: KVNamespace;
  GEMINI_ENABLED?: string;
  SESSION_SECRET?: string;
  /** Comma-separated allowlist of emails permitted to hold the `pro` tier. */
  PRO_TIER_EMAILS?: string;
  ENVIRONMENT?: string;
}

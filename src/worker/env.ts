/** Cloudflare Worker bindings & environment variables for Value Prism. */
export interface Env {
  DB?: D1Database;
  VALUE_PRISM_KV?: KVNamespace;
  GEMINI_ENABLED?: string;
  GEMINI_API_KEY?: string;
  TWELVE_DATA_API_KEY?: string;
  TWELVE_DATA_DAILY_CAP?: string;
  TWELVE_DATA_MINUTE_CAP?: string;
  EODHD_API_KEY?: string;
  ALLOW_EODHD_ENTERPRISE?: string;
  MARKETAUX_API_KEY?: string;
  OPENFIGI_API_KEY?: string;
  SEC_EDGAR_USER_AGENT?: string;
  EDINET_API_KEY?: string;
  ENABLE_LIVE_ETF_CSV?: string;
  GROUNDING_MONTHLY_CAP?: string;
  GROUNDING_DAILY_CAP?: string;
  SYNC_ADMIN_TOKEN?: string;
  SESSION_SECRET?: string;
  /** Comma-separated allowlist of emails permitted to hold the `pro` Copilot tier. */
  PRO_TIER_EMAILS?: string;
  ENVIRONMENT?: string;
}

import { Hono } from 'hono';

export interface Env {
  DB: D1Database;
  VALUE_PRISM_KV: KVNamespace;
  GEMINI_API_KEY?: string;
  TWELVE_DATA_API_KEY?: string;
  EODHD_API_KEY?: string;
  ALLOW_EODHD_ENTERPRISE?: string;
  MARKETAUX_API_KEY?: string;
  OPENFIGI_API_KEY?: string;
  SEC_EDGAR_USER_AGENT?: string;
  EDINET_API_KEY?: string;
  GROUNDING_MONTHLY_CAP?: string;
  GROUNDING_DAILY_CAP?: string;
  ENVIRONMENT?: string;
}

const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => {
  return c.json({
    service: 'value-prism',
    status: 'ok',
    runtime: 'cloudflare-workers',
    timestamp: new Date().toISOString(),
  });
});

export default {
  fetch: app.fetch,
};

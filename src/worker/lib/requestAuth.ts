import type { Context } from 'hono';
import type { Env } from '../env';
import {
  extractSessionCookie,
  isProductionEnvironment,
  ProductionSecretError,
  resolveSessionSecret,
  verifySessionToken,
  type SessionUser,
} from './auth';

export async function verifySyncTokenConstantTime(
  provided: string | undefined,
  expected: string,
): Promise<boolean> {
  if (!provided) return false;
  const enc = new TextEncoder();
  const [aBuf, bBuf] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(provided)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  const a = new Uint8Array(aBuf);
  const b = new Uint8Array(bBuf);
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Session-verification helper with production fail-closed semantics: when `ENVIRONMENT=production`
 * runs without `SESSION_SECRET`, every session verifies as unauthenticated instead of trusting
 * tokens forged with the local development fallback secret.
 */
export async function getAuthenticatedUser(c: Context<{ Bindings: Env }>): Promise<SessionUser | null> {
  const token = extractSessionCookie(c.req.header('cookie'));
  try {
    return await verifySessionToken(token, resolveSessionSecret(c.env));
  } catch (error) {
    if (error instanceof ProductionSecretError) return null;
    throw error;
  }
}

/**
 * Fail-closed authorization for the mutating batch-job endpoints (`/api/jobs/sync`,
 * `/api/jobs/ingest-holdings`). Returns a ready-to-return JSON `Response` when the caller is not
 * authorized, or `null` when the request may proceed (valid token, or non-production with no
 * token configured for local development).
 */
export async function authorizeSyncTrigger(
  c: Context<{ Bindings: Env }>,
  triggerLabel: string,
): Promise<Response | null> {
  const expectedToken = c.env?.SYNC_ADMIN_TOKEN?.trim();
  if (!expectedToken) {
    if (isProductionEnvironment(c.env)) {
      return c.json(
        {
          error: `SYNC_ADMIN_TOKEN must be configured in production before ${triggerLabel} can be triggered.`,
          code: 'SYNC_TOKEN_REQUIRED',
        },
        503,
      );
    }
    return null;
  }
  const provided = c.req.header('x-sync-token');
  const valid = await verifySyncTokenConstantTime(provided, expectedToken);
  if (!valid) {
    return c.json({ error: `Unauthorized ${triggerLabel} trigger`, code: 'UNAUTHORIZED' }, 401);
  }
  return null;
}

/** Seeded demo Pro analyst — the only self-serve Pro identity outside production. */
export const DEMO_PRO_TIER_EMAIL = 'pro.analyst@valueprism.app';

/**
 * Prevents self-service Pro tier escalation: requests for `pro` are honored only for emails on the
 * `PRO_TIER_EMAILS` allowlist (or the seeded demo identity in non-production). Everyone else is
 * transparently downgraded to `free` instead of erroring, so tier claims stay honest.
 */
export function resolveRequestedTier(
  env: Env | undefined,
  requestedTier: 'free' | 'pro',
  email: string,
): { tier: 'free' | 'pro'; downgraded: boolean } {
  if (requestedTier !== 'pro') {
    return { tier: 'free', downgraded: false };
  }
  const normalizedEmail = email.trim().toLowerCase();
  const allowRaw = env?.PRO_TIER_EMAILS?.trim();
  if (allowRaw) {
    const allowed = allowRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .includes(normalizedEmail);
    return { tier: allowed ? 'pro' : 'free', downgraded: !allowed };
  }
  if (normalizedEmail === DEMO_PRO_TIER_EMAIL && !isProductionEnvironment(env)) {
    return { tier: 'pro', downgraded: false };
  }
  return { tier: 'free', downgraded: true };
}

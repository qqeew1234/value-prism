import { describe, expect, it } from 'vitest';
import { createApp, type Env } from '@/worker/index';
import { signSessionToken } from '@/worker/lib/auth';

describe('Value Prism Hono Edge API Integration', () => {
  const app = createApp();

  it('GET /api/health confirms zero non-allowlisted equities and no secret leakage', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      universeAudit: { totalSecurities: number; nonAllowlistedCount: number; countriesCovered: number };
    };
    expect(body.status).toBe('ok');
    expect(body.universeAudit.totalSecurities).toBe(45);
    expect(body.universeAudit.countriesCovered).toBe(23);
    expect(body.universeAudit.nonAllowlistedCount).toBe(0);
  });

  it('GET /api/pulse returns 7 anchor ETFs, 6 exchange clocks, treemap, and AI briefing', async () => {
    const res = await app.request('/api/pulse');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      etfs: unknown[];
      exchangeSessions: unknown[];
      treemapSecurities: unknown[];
      briefing: { aiProvenance: { regulation: string } };
    };
    expect(body.etfs).toHaveLength(7);
    expect(body.exchangeSessions).toHaveLength(6);
    expect(body.treemapSecurities).toHaveLength(45);
    expect(body.briefing.aiProvenance.regulation).toBe('EU_AI_ACT_ART_50');
  });

  it('GET /api/search finds developed equities by name, ticker, or FIGI', async () => {
    const res = await app.request('/api/search?q=toyota');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { hits: Array<{ primaryTicker: string; countryCode: string }> };
    expect(body.hits.some((h) => h.primaryTicker === '7203' && h.countryCode === 'JP')).toBe(true);

    const figiRes = await app.request('/api/search?q=BBG001S5V8V9');
    const figiBody = (await figiRes.json()) as { hits: Array<{ shareClassFigi: string }> };
    expect(figiBody.hits[0]?.shareClassFigi).toBe('BBG001S5V8V9');
  });

  it('GET /api/screener filters by country, F-Score, and converts GBX to USD', async () => {
    const res = await app.request('/api/screener?countries=GB&minFScore=6&currency=USD');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      currency: string;
      rows: Array<{ countryCode: string; piotroskiFScore: number; displayCurrency: string; normalizedGbpPrice?: number }>;
    };
    expect(body.currency).toBe('USD');
    expect(body.rows.length).toBeGreaterThanOrEqual(2);
    for (const row of body.rows) {
      expect(row.countryCode).toBe('GB');
      expect(row.piotroskiFScore).toBeGreaterThanOrEqual(6);
      expect(row.displayCurrency).toBe('USD');
      expect(row.normalizedGbpPrice).toBeGreaterThan(0);
    }
  });

  it('GET /api/stocks/:figi and /bars return Shell multi-listings and strictly ascending UTC-second bars', async () => {
    const detailRes = await app.request('/api/stocks/BBG001S5V8V9');
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()) as {
      security: { name: string };
      listings: unknown[];
      valueTrapReport: { thesisStatus: string };
    };
    expect(detail.security.name).toBe('Shell plc');
    expect(detail.listings.length).toBe(3);
    expect(detail.valueTrapReport.thesisStatus).toBe('strengthening');

    const barsRes = await app.request('/api/stocks/BBG001S5V8V9/bars?range=6M');
    expect(barsRes.status).toBe(200);
    const barsBody = (await barsRes.json()) as {
      bars: Array<{ timestampSec: number }>;
      markers: Array<{ time: number }>;
    };
    expect(barsBody.bars.length).toBeGreaterThan(100);
    for (let i = 1; i < barsBody.bars.length; i += 1) {
      expect(barsBody.bars[i].timestampSec).toBeGreaterThan(barsBody.bars[i - 1].timestampSec);
      expect(barsBody.bars[i].timestampSec).toBeLessThan(9_999_999_999);
    }
  });

  it('GET /api/etfs and /api/wire return ETF comparison matrix, diffs, and filings', async () => {
    const etfsRes = await app.request('/api/etfs');
    expect(etfsRes.status).toBe(200);
    const etfsBody = (await etfsRes.json()) as {
      etfs: unknown[];
      consensusHoldings: unknown[];
      rebalancingDiffs: unknown[];
    };
    expect(etfsBody.etfs).toHaveLength(7);
    expect(etfsBody.consensusHoldings.length).toBeGreaterThan(0);
    expect(etfsBody.rebalancingDiffs.length).toBeGreaterThan(0);

    const etfDetailRes = await app.request('/api/etfs/IWVL');
    expect(etfDetailRes.status).toBe(200);
    const etfDetail = (await etfDetailRes.json()) as {
      etf: { ticker: string };
      holdings: unknown[];
      sectorBreakdown: unknown[];
      countryBreakdown: unknown[];
    };
    expect(etfDetail.etf.ticker).toBe('IWVL');
    expect(etfDetail.holdings.length).toBeGreaterThan(20);
    expect(etfDetail.sectorBreakdown.length).toBeGreaterThan(0);
    expect(etfDetail.countryBreakdown.length).toBeGreaterThan(0);

    const missingEtf = await app.request('/api/etfs/UNKNOWN');
    expect(missingEtf.status).toBe(404);

    const wireRes = await app.request('/api/wire?regime=JP_EDINET');
    expect(wireRes.status).toBe(200);
    const wireBody = (await wireRes.json()) as { filings: Array<{ regime: string }> };
    expect(wireBody.filings.length).toBeGreaterThan(0);
    expect(wireBody.filings.every((f) => f.regime === 'JP_EDINET')).toBe(true);
  });

  it('POST /api/copilot enforces auth tier, streams SSE with geminiDisabled=true when GEMINI_ENABLED=false, and supports Watchlist & Forensic Audit', async () => {
    // 1. Unauthenticated visitor blocked with 403
    const guestRes = await app.request('/api/copilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        figi: 'BBG001S5V8V9',
        query: 'Evaluate Shell shareholder yield vs capital discipline',
        mode: 'standard',
        enableGrounding: false,
      }),
    });
    expect(guestRes.status).toBe(403);

    // 2. Sign in as Free tier and capture Set-Cookie
    const loginRes = await app.request('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tester@valueprism.app', displayName: 'Tester', tier: 'free' }),
    });
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('vp_session=');
    const cookieHeader = setCookie.split(';')[0];

    // 3. Authenticated Copilot streams cleanly with Gemini disabled by default
    const res = await app.request(
      '/api/copilot',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: cookieHeader },
        body: JSON.stringify({
          figi: 'BBG001S5V8V9',
          query: 'Evaluate Shell shareholder yield vs capital discipline',
          mode: 'standard',
          enableGrounding: false,
        }),
      },
      { GEMINI_ENABLED: 'false' },
    );
    expect(res.status).toBe(200);
    const sseText = await res.text();
    expect(sseText).toContain('event: meta');
    expect(sseText).toContain('"geminiDisabled":true');
    expect(sseText).toContain('EU_AI_ACT_ART_50');
    expect(sseText).toContain('event: done');

    // 4. Watchlist add + Tier 3 Forensic Audit
    const wlRes = await app.request('/api/watchlist/BBG001S5V8V9', {
      method: 'POST',
      headers: { cookie: cookieHeader },
    });
    expect(wlRes.status).toBe(200);

    const forensicRes = await app.request(
      '/api/stocks/BBG001S5V8V9/forensic-audit',
      { method: 'POST' },
      { GEMINI_ENABLED: 'false' },
    );
    expect(forensicRes.status).toBe(200);
    const forensicBody = (await forensicRes.json()) as { geminiMode: string; audit: { aiProvenance: { modelId: string } } };
    expect(forensicBody.geminiMode).toBe('disabled');
    expect(forensicBody.audit.aiProvenance.modelId).toBe('gemini-4-carbon');
  });

  it('GET /api/sync/status and POST /api/jobs/sync execute batch sync and enforce SYNC_ADMIN_TOKEN', async () => {
    const statusRes = await app.request('/api/sync/status');
    expect(statusRes.status).toBe(200);
    const statusBody = (await statusRes.json()) as {
      cronSchedule: string;
      stages: string[];
      adapters: Record<string, string>;
    };
    expect(statusBody.cronSchedule).toBe('0 6 * * 1-5');
    expect(statusBody.stages).toHaveLength(7);

    // Protected mode: reject missing/wrong token with 401
    const unauthRes = await app.request(
      '/api/jobs/sync',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-sync-token': 'wrong-token' },
        body: JSON.stringify({ stages: ['fx_ecb'] }),
      },
      { SYNC_ADMIN_TOKEN: 'super-secret-sync-token' },
    );
    expect(unauthRes.status).toBe(401);

    // Valid token executes cleanly
    const authRes = await app.request(
      '/api/jobs/sync',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-sync-token': 'super-secret-sync-token' },
        body: JSON.stringify({ stages: ['fx_ecb', 'daily_briefing'] }),
      },
      { SYNC_ADMIN_TOKEN: 'super-secret-sync-token' },
    );
    expect(authRes.status).toBe(200);
    const syncBody = (await authRes.json()) as { status: string; briefingsUpdated: number; fxUpdated: number };
    expect(syncBody.status).toBe('completed');
    expect(syncBody.fxUpdated).toBeGreaterThan(0);
    expect(syncBody.briefingsUpdated).toBe(1);
  });
});

describe('Production Security Hardening (fail-closed guards)', () => {
  const app = createApp();

  it('applies security headers to worker-generated /api responses', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin');
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain('frame-ancestors');
  });

  it('fails closed on POST /api/auth/session when production runs without SESSION_SECRET', async () => {
    const res = await app.request(
      '/api/auth/session',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'tester@valueprism.app', displayName: 'Tester', tier: 'free' }),
      },
      { ENVIRONMENT: 'production' },
    );
    expect(res.status).toBe(503);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('SESSION_SECRET_REQUIRED');
  });

  it('invalidates dev-fallback-secret sessions when production runs without SESSION_SECRET', async () => {
    // Token forged with the local development fallback secret (the pre-hardening attack vector).
    const forgedToken = await signSessionToken(
      { userId: 'usr-pro-attacker', email: 'attacker@valueprism.app', displayName: 'Attacker', tier: 'pro' },
    );
    const res = await app.request(
      '/api/auth/me',
      { headers: { cookie: `vp_session=${encodeURIComponent(forgedToken)}` } },
      { ENVIRONMENT: 'production' },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { authenticated: boolean };
    expect(body.authenticated).toBe(false);
  });

  it('sets the Secure cookie flag and honors the Pro tier allowlist in production', async () => {
    const env = {
      ENVIRONMENT: 'production',
      SESSION_SECRET: 'production-session-secret',
      PRO_TIER_EMAILS: 'lead@valueprism.app',
    };

    // Allowlisted email keeps the requested pro tier + Secure cookie.
    const proRes = await app.request(
      '/api/auth/session',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'lead@valueprism.app', displayName: 'Lead', tier: 'pro' }),
      },
      env,
    );
    expect(proRes.status).toBe(200);
    expect(proRes.headers.get('set-cookie')).toContain('; Secure');
    const proBody = (await proRes.json()) as {
      user: { tier: string };
      tierRequested: string;
      tierDowngraded: boolean;
      dailyCopilotLimit: number;
    };
    expect(proBody.user.tier).toBe('pro');
    expect(proBody.tierRequested).toBe('pro');
    expect(proBody.tierDowngraded).toBe(false);
    expect(proBody.dailyCopilotLimit).toBe(50);

    // Non-allowlisted email is transparently downgraded to free instead of escalating.
    const downgradeRes = await app.request(
      '/api/auth/session',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'visitor@valueprism.app', displayName: 'Visitor', tier: 'pro' }),
      },
      env,
    );
    expect(downgradeRes.status).toBe(200);
    const downBody = (await downgradeRes.json()) as {
      user: { tier: string };
      tierDowngraded: boolean;
      dailyCopilotLimit: number;
    };
    expect(downBody.user.tier).toBe('free');
    expect(downBody.tierDowngraded).toBe(true);
    expect(downBody.dailyCopilotLimit).toBe(5);

    // Production without an allowlist downgrades even the seeded demo Pro identity.
    const noAllowlistRes = await app.request(
      '/api/auth/session',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'pro.analyst@valueprism.app', displayName: 'Demo', tier: 'pro' }),
      },
      { ENVIRONMENT: 'production', SESSION_SECRET: 'production-session-secret' },
    );
    expect(noAllowlistRes.status).toBe(200);
    const noAllowBody = (await noAllowlistRes.json()) as { user: { tier: string }; tierDowngraded: boolean };
    expect(noAllowBody.user.tier).toBe('free');
    expect(noAllowBody.tierDowngraded).toBe(true);
  });

  it('keeps the seeded demo Pro identity working outside production (dev UX unchanged)', async () => {
    const res = await app.request('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'pro.analyst@valueprism.app', displayName: 'Demo', tier: 'pro' }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { user: { tier: string }; tierDowngraded: boolean; dailyCopilotLimit: number };
    expect(body.user.tier).toBe('pro');
    expect(body.tierDowngraded).toBe(false);
    expect(body.dailyCopilotLimit).toBe(50);
  });

  it('fails closed on POST /api/jobs/sync when production runs without SYNC_ADMIN_TOKEN', async () => {
    const res = await app.request(
      '/api/jobs/sync',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stages: ['fx_ecb'] }),
      },
      { ENVIRONMENT: 'production' },
    );
    expect(res.status).toBe(503);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('SYNC_TOKEN_REQUIRED');
  });

  it('returns a JSON 404 with security headers for unknown API routes', async () => {
    const res = await app.request('/api/does-not-exist');
    expect(res.status).toBe(404);
    const body = (await res.json()) as { code: string; path: string };
    expect(body.code).toBe('NOT_FOUND');
    expect(body.path).toBe('/api/does-not-exist');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
  });

  it('maps unhandled handler errors to a sanitized JSON 500 without leaking internals', async () => {
    const explodingDb = {
      prepare: () => {
        throw new Error('boom-secret-marker');
      },
    } as unknown as NonNullable<Env['DB']>;
    const res = await app.request('/api/health', undefined, { DB: explodingDb } as Env);
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain('boom-secret-marker');
    const body = JSON.parse(text) as { error: string; code: string };
    expect(body.error).toBe('Internal server error');
    expect(body.code).toBe('INTERNAL_ERROR');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
  });

  it('caches successful public GET responses for 60s and never caches errors or /api/health', async () => {
    const cacheApp = createApp();

    const first = await cacheApp.request('/api/pulse');
    expect(first.status).toBe(200);
    expect(first.headers.get('x-cache')).toBe('MISS');
    const firstBody = await first.text();

    const second = await cacheApp.request('/api/pulse');
    expect(second.status).toBe(200);
    expect(second.headers.get('x-cache')).toBe('HIT');
    expect(await second.text()).toBe(firstBody);
    // Security headers still apply on cache hits (middleware order: security wraps cache).
    expect(second.headers.get('x-content-type-options')).toBe('nosniff');

    // Live-audit endpoint stays uncached.
    const health = await cacheApp.request('/api/health');
    expect(health.status).toBe(200);
    expect(health.headers.get('x-cache')).toBeNull();

    // Error responses are never stored (repeat request remains a fresh 404).
    const missing1 = await cacheApp.request('/api/etfs/UNKNOWN');
    expect(missing1.status).toBe(404);
    const missing2 = await cacheApp.request('/api/etfs/UNKNOWN');
    expect(missing2.status).toBe(404);
    expect(missing2.headers.get('x-cache')).not.toBe('HIT');
  });
});

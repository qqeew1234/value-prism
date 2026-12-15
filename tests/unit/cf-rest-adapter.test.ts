import { describe, expect, it, vi } from 'vitest';
import { createD1RestAdapter, createKvRestAdapter } from '../../scripts/cf-rest';
import { parseSyncArgs } from '../../scripts/run-sync-direct';

const CF = {
  accountId: 'acc-123',
  apiToken: 'test-token',
  databaseId: 'db-456',
  kvNamespaceId: 'ns-789',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

describe('D1 REST adapter (GitHub Actions direct sync)', () => {
  it('maps prepare/bind/all/first/run onto the D1 query endpoint', async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      return jsonResponse({
        success: true,
        result: [{ success: true, results: [{ id: 'sec-1' }], meta: { changes: 1, last_row_id: 7 } }],
      });
    }) as unknown as typeof fetch;

    const db = createD1RestAdapter({ ...CF, fetchImpl });
    const all = await db.prepare('SELECT * FROM securities WHERE id = ?').bind('sec-1').all<{ id: string }>();
    expect(all.results).toEqual([{ id: 'sec-1' }]);
    expect(calls[0].url).toBe('https://api.cloudflare.com/client/v4/accounts/acc-123/d1/database/db-456/query');
    expect(calls[0].body).toEqual({ sql: 'SELECT * FROM securities WHERE id = ?', params: ['sec-1'] });

    const first = await db.prepare('SELECT * FROM anchor_etfs WHERE ticker = ?').bind('IWVL').first<{ id: string }>();
    expect(first).toEqual({ id: 'sec-1' });

    const run = await db.prepare('UPDATE anchor_etfs SET last_synced_at = ? WHERE ticker = ?').bind('2026-12-10', 'IWVL').run();
    expect(run).toEqual({ success: true, meta: { changes: 1, last_row_id: 7 } });
    // Numeric bind params stay numeric (caps, weights) rather than strings.
    expect((calls[2].body as { params: unknown[] }).params).toEqual(['2026-12-10', 'IWVL']);
  });

  it('posts db.batch as the REST batch body and surfaces statement errors', async () => {
    const bodies: unknown[] = [];
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return jsonResponse({ success: true, result: [{ success: true, meta: { changes: 1 } }, { success: true, meta: { changes: 2 } }] });
    }) as unknown as typeof fetch;

    const db = createD1RestAdapter({ ...CF, fetchImpl });
    const out = await db.batch([
      db.prepare('INSERT INTO fx_rates (base_currency) VALUES (?)').bind('EUR'),
      db.prepare('INSERT INTO fx_rates (base_currency) VALUES (?)').bind('USD'),
    ]);
    expect(bodies[0]).toEqual({
      batch: [
        { sql: 'INSERT INTO fx_rates (base_currency) VALUES (?)', params: ['EUR'] },
        { sql: 'INSERT INTO fx_rates (base_currency) VALUES (?)', params: ['USD'] },
      ],
    });
    expect(out).toHaveLength(2);

    const failing = createD1RestAdapter({
      ...CF,
      fetchImpl: vi.fn(async () =>
        jsonResponse({ success: false, errors: [{ message: 'no such table: fx_rates' }] }, 400),
      ) as unknown as typeof fetch,
    });
    await expect(failing.prepare('SELECT 1').all()).rejects.toThrow('no such table: fx_rates');
  });
});

describe('KV REST adapter (GitHub Actions direct sync)', () => {
  it('implements get/put/delete/list over the KV REST endpoints', async () => {
    const seen: Array<{ url: string; method: string; body?: string }> = [];
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      const u = String(url);
      seen.push({ url: u, method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? init.body : undefined });
      if (init?.method === 'GET' && u.includes('/values/')) {
        return u.endsWith('missing')
          ? new Response('not found', { status: 404 })
          : new Response('cached-value', { status: 200 });
      }
      if (init?.method === 'GET') {
        return jsonResponse({
          success: true,
          result: [{ name: 'http-cache:/api/pulse' }],
          result_info: { cursor: '' },
        });
      }
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;

    const kv = createKvRestAdapter({ ...CF, fetchImpl });
    await expect(kv.get('some:key')).resolves.toBe('cached-value');
    await expect(kv.get('missing')).resolves.toBeNull();

    await kv.put('sync:latest', '{"status":"completed"}', { expirationTtl: 86_400 });
    const put = seen.find((s) => s.method === 'PUT');
    expect(put?.url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/acc-123/storage/kv/namespaces/ns-789/values/sync%3Alatest?expiration_ttl=86400',
    );
    expect(put?.body).toBe('{"status":"completed"}');

    await kv.delete('sync:latest');
    expect(seen.some((s) => s.method === 'DELETE')).toBe(true);

    const page = await kv.list({ prefix: 'http-cache:' });
    expect(page.keys).toEqual([{ name: 'http-cache:/api/pulse' }]);
    expect(page.list_complete).toBe(true);
    expect(seen.at(-1)?.url).toContain('/keys?prefix=http-cache%3A');
  });
});

describe('run-sync-direct argument parsing', () => {
  it('parses stages/credits/flags and rejects unknown stages', () => {
    const args = parseSyncArgs(['--stages', 'fx_ecb,quotes', '--max-quote-credits', '5', '--update-existing-only', 'false']);
    expect(args.stages).toEqual(['fx_ecb', 'quotes']);
    expect(args.maxQuoteCredits).toBe(5);
    expect(args.updateExistingOnly).toBe(false);
    expect(() => parseSyncArgs(['--stages', 'bogus'])).toThrow('Invalid --stages');
    expect(() => parseSyncArgs(['--nope'])).toThrow('Unknown argument');
  });
});

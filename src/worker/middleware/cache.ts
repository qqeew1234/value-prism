import type { MiddlewareHandler } from 'hono';
import type { Env } from '../env';
import { createCacheStore, InMemoryCacheStore } from '../lib/cache';

export const HTTP_CACHE_TTL_SECONDS = 300;
export const L1_HTTP_CACHE_TTL_SECONDS = 60;
export const PUBLIC_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

/**
 * Public, user-independent read paths eligible for multi-tier HTTP response caching.
 * Deliberately excludes: /api/health (live audit), /api/screener?watchlistOnly=true (per-user),
 * /api/auth/* and /api/watchlist* (per-user), /api/copilot (SSE, POST), /api/sync/*, and all mutations.
 */
export function isCacheableReadPath(path: string, url: URL): boolean {
  if (
    path === '/api/pulse' ||
    path === '/api/anchor-etfs' ||
    path === '/api/etfs' ||
    path === '/api/wire' ||
    path === '/api/search' ||
    path === '/api/compare'
  ) {
    return true;
  }
  if (path === '/api/screener') {
    const wl = url.searchParams.get('watchlistOnly');
    return wl !== 'true' && wl !== '1';
  }
  if (path.startsWith('/api/etfs/')) return true;
  if (path.startsWith('/api/stocks/')) {
    return !path.endsWith('/forensic-audit');
  }
  return false;
}

/**
 * Multi-tier cache for public read endpoints:
 * L1 isolate-local memory (60s) -> L2 Cloudflare KV (300s when bound) + browser/edge Cache-Control.
 * Only successful JSON GET responses are stored; errors and personalized/mutating routes never enter.
 */
export function createHttpCacheMiddleware(l1HttpCache: InMemoryCacheStore): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    const url = new URL(c.req.url);
    if (c.req.method !== 'GET' || !isCacheableReadPath(c.req.path, url) || c.req.header('authorization')) {
      await next();
      return;
    }
    const cacheKey = `http-cache:${url.pathname}${url.search}`;

    let cached = await l1HttpCache.get(cacheKey);
    if (cached === null && c.env?.VALUE_PRISM_KV) {
      const kvCache = createCacheStore(c.env.VALUE_PRISM_KV);
      cached = await kvCache.get(cacheKey);
      if (cached !== null) {
        await l1HttpCache.put(cacheKey, cached, L1_HTTP_CACHE_TTL_SECONDS);
      }
    }

    if (cached !== null) {
      return c.body(cached, 200, {
        'Content-Type': 'application/json',
        'X-Cache': 'HIT',
        'Cache-Control': PUBLIC_CACHE_CONTROL,
      });
    }

    await next();
    if (c.res.status === 200 && (c.res.headers.get('content-type') ?? '').includes('application/json')) {
      try {
        const body = await c.res.clone().text();
        await l1HttpCache.put(cacheKey, body, L1_HTTP_CACHE_TTL_SECONDS);
        if (c.env?.VALUE_PRISM_KV) {
          const kvCache = createCacheStore(c.env.VALUE_PRISM_KV);
          await kvCache.put(cacheKey, body, HTTP_CACHE_TTL_SECONDS);
        }
        c.res.headers.set('X-Cache', 'MISS');
        c.res.headers.set('Cache-Control', PUBLIC_CACHE_CONTROL);
      } catch {
        // Cache writes are best-effort; a failed put must never fail the response.
      }
    }
  };
}

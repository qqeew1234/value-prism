interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 100;

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export function peekCachedJson<T>(url: string): T | null {
  const entry = responseCache.get(url);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    responseCache.delete(url);
    return null;
  }
  return entry.value as T;
}

export function cachedFetchJson<T>(url: string, ttlMs = DEFAULT_TTL_MS): Promise<T> {
  const cached = peekCachedJson<T>(url);
  if (cached !== null) {
    return Promise.resolve(cached);
  }

  const existing = inFlightRequests.get(url);
  if (existing) {
    return existing as Promise<T>;
  }

  const req = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      const data = (await res.json()) as T;
      if (responseCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = responseCache.keys().next().value;
        if (oldestKey !== undefined) {
          responseCache.delete(oldestKey);
        }
      }
      responseCache.set(url, { value: data, expiresAt: Date.now() + ttlMs });
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(url);
    });

  inFlightRequests.set(url, req);
  return req;
}

export function invalidateApiCache(prefix?: string): void {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
}

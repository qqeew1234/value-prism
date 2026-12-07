export interface CacheStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, ttlSeconds?: number): Promise<void>;
  increment(key: string, ttlSeconds?: number): Promise<number>;
}

export class KvCacheStore implements CacheStore {
  constructor(private readonly kv: KVNamespace) {}

  async get(key: string): Promise<string | null> {
    return this.kv.get(key);
  }

  async put(key: string, value: string, ttlSeconds?: number): Promise<void> {
    await this.kv.put(key, value, ttlSeconds ? { expirationTtl: Math.max(60, ttlSeconds) } : undefined);
  }

  async increment(key: string, ttlSeconds = 86400 * 35): Promise<number> {
    const raw = await this.kv.get(key);
    const next = (raw ? Number.parseInt(raw, 10) || 0 : 0) + 1;
    await this.kv.put(key, String(next), { expirationTtl: Math.max(60, ttlSeconds) });
    return next;
  }
}

export class InMemoryCacheStore implements CacheStore {
  private readonly store = new Map<string, { value: string; expiresAt?: number }>();

  async get(key: string): Promise<string | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async put(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined,
    });
  }

  async increment(key: string, ttlSeconds?: number): Promise<number> {
    const raw = await this.get(key);
    const next = (raw ? Number.parseInt(raw, 10) || 0 : 0) + 1;
    await this.put(key, String(next), ttlSeconds);
    return next;
  }

  clear(): void {
    this.store.clear();
  }
}

export function createCacheStore(kv?: KVNamespace): CacheStore {
  return kv ? new KvCacheStore(kv) : new InMemoryCacheStore();
}

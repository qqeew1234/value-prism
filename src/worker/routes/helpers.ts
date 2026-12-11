import { Hono, type Context } from 'hono';
import type { Env } from '../env';
import { ValuePrismRepository } from '../db/repository';
import { createCacheStore, type CacheStore } from '../lib/cache';
import {
  DEFAULT_TWELVE_DATA_DAILY_CAP,
  DEFAULT_TWELVE_DATA_MINUTE_CAP,
} from '../services/market-data';

/** Shared app/context types for route registration modules. */
export type ApiApp = Hono<{ Bindings: Env }>;
export type ApiContext = Context<{ Bindings: Env }>;

/** Per-request repository bound to the ambient D1 binding (or in-memory seed). */
export function repoOf(c: ApiContext): ValuePrismRepository {
  return new ValuePrismRepository(c.env?.DB);
}

/** Per-request cache bound to the ambient KV binding (or in-memory). */
export function cacheOf(c: ApiContext): CacheStore {
  return createCacheStore(c.env?.VALUE_PRISM_KV);
}

/** Twelve Data credit caps (env-overridable, shared provider defaults). */
export function twelveDataCaps(env: Env | undefined): { dailyCap: number; minuteCap: number } {
  return {
    dailyCap: Number(env?.TWELVE_DATA_DAILY_CAP ?? DEFAULT_TWELVE_DATA_DAILY_CAP),
    minuteCap: Number(env?.TWELVE_DATA_MINUTE_CAP ?? DEFAULT_TWELVE_DATA_MINUTE_CAP),
  };
}

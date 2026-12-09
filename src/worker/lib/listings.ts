/** Minimal listing shape needed to resolve a security's primary listing. */
export interface ListingRef {
  securityId: string;
  isPrimary: boolean;
  localTicker: string;
}

/**
 * securityId -> primary local ticker.
 * First-seen wins unless a later row is marked primary (repository ordering is not guaranteed).
 */
export function buildPrimaryTickerMap<T extends ListingRef>(listings: T[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const l of listings) {
    if (l.isPrimary || !map.has(l.securityId)) {
      map.set(l.securityId, l.localTicker);
    }
  }
  return map;
}

/** securityId -> primary listing row (same precedence rule as {@link buildPrimaryTickerMap}). */
export function buildPrimaryListingMap<T extends ListingRef>(listings: T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const l of listings) {
    if (l.isPrimary || !map.has(l.securityId)) {
      map.set(l.securityId, l);
    }
  }
  return map;
}

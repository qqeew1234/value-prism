export interface Form4Transaction {
  executiveName: string;
  transactionCode: 'P' | 'S' | 'M' | 'A';
  shares: number;
  pricePerShare: number;
  transactionDate: string; // YYYY-MM-DD
}

export interface Form4ClusterSignal {
  detected: boolean;
  distinctExecutives: string[];
  totalPurchaseValueUsd: number;
  windowDays: number;
}

export interface XbrlFactPoint {
  end: string;
  fy?: number;
  val: number;
  form?: string;
}

/**
 * Simple deterministic token bucket enforcing <= 8 req/sec (safety margin under SEC 10 req/sec limit).
 */
export class SecRateLimiter {
  private tokens: number;
  private lastRefillMs: number;

  constructor(
    private readonly maxTokensPerSec = 8,
    private readonly nowFn: () => number = () => Date.now(),
  ) {
    this.tokens = maxTokensPerSec;
    this.lastRefillMs = nowFn();
  }

  tryAcquire(): boolean {
    const now = this.nowFn();
    const elapsedSec = (now - this.lastRefillMs) / 1000;
    if (elapsedSec > 0) {
      this.tokens = Math.min(this.maxTokensPerSec, this.tokens + elapsedSec * this.maxTokensPerSec);
      this.lastRefillMs = now;
    }
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }
}

/**
 * Detects SEC Form 4 Insider Cluster Buying: >= 3 distinct executives executing
 * open-market purchases ('P') within a rolling 30-day window.
 */
export function detectForm4ClusterBuying(
  transactions: Form4Transaction[],
  windowDays = 30,
): Form4ClusterSignal {
  const purchases = transactions
    .filter((t) => t.transactionCode === 'P' && t.shares > 0)
    .sort((a, b) => Date.parse(a.transactionDate) - Date.parse(b.transactionDate));

  let bestExecs: string[] = [];
  let bestValue = 0;

  for (let i = 0; i < purchases.length; i += 1) {
    const startMs = Date.parse(purchases[i].transactionDate);
    const endMs = startMs + windowDays * 86_400_000;
    const execSet = new Set<string>();
    let totalVal = 0;

    for (let j = i; j < purchases.length; j += 1) {
      const tMs = Date.parse(purchases[j].transactionDate);
      if (tMs > endMs) break;
      execSet.add(purchases[j].executiveName.trim().toLowerCase());
      totalVal += purchases[j].shares * purchases[j].pricePerShare;
    }

    if (execSet.size > bestExecs.length) {
      bestExecs = Array.from(execSet);
      bestValue = totalVal;
    }
  }

  return {
    detected: bestExecs.length >= 3,
    distinctExecutives: bestExecs,
    totalPurchaseValueUsd: Math.round(bestValue),
    windowDays,
  };
}

/**
 * Extracts XBRL companyfacts time series strictly ordered by `end` date (never `fy`).
 */
export function extractXbrlTimeSeriesByEndDate(facts: XbrlFactPoint[]): Array<{ endDate: string; value: number }> {
  const byEnd = new Map<string, number>();
  for (const f of facts) {
    if (!f.end) continue;
    byEnd.set(f.end, f.val);
  }
  return Array.from(byEnd.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([endDate, value]) => ({ endDate, value }));
}

export async function fetchSecSubmissions(
  cik10: string,
  userAgent: string,
  limiter: SecRateLimiter,
  fetchImpl: typeof fetch = fetch,
): Promise<unknown> {
  if (!userAgent || !userAgent.includes('@')) {
    throw new Error('SEC EDGAR requires a declared User-Agent header with contact email.');
  }
  if (!limiter.tryAcquire()) {
    throw new Error('SEC EDGAR rate limit exceeded (<= 8 req/sec guard).');
  }
  const padded = cik10.replace(/\D/g, '').padStart(10, '0');
  const res = await fetchImpl(`https://data.sec.gov/submissions/CIK${padded}.json`, {
    headers: { 'User-Agent': userAgent, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`SEC EDGAR HTTP ${res.status}`);
  }
  return res.json();
}

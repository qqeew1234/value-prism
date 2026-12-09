/**
 * Typed JSON API client for direct (non-cached) requests.
 * Cached GET reads go through `cachedFetchJson` in apiCache.ts; mutations,
 * searches, and personalized reads go through here so every call site gets
 * consistent `ok` checks and structured errors instead of silent failures.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function toApiError(res: Response): Promise<ApiError> {
  const fallback = `HTTP ${res.status}`;
  try {
    const body = (await res.clone().json()) as { error?: string; code?: string };
    return new ApiError(body.error ?? fallback, res.status, body.code);
  } catch {
    return new ApiError(fallback, res.status);
  }
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', ...init });
  if (!res.ok) throw await toApiError(res);
  return (await res.json()) as T;
}

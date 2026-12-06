export interface OpenFigiJob {
  idType: 'ID_ISIN';
  idValue: string;
  micCode?: string;
}

export interface ResolvedFigiEntity {
  isin: string;
  shareClassFigi: string;
  compositeFigi: string;
  venueFigi: string;
  ticker: string;
  micCode: string;
  name: string;
}

export interface OpenFigiClientOptions {
  apiKey?: string;
  fetchImpl?: typeof fetch;
}

const OPENFIGI_ENDPOINT = 'https://api.openfigi.com/v3/mapping';
const MAX_JOBS_PER_BATCH = 100;

/**
 * Resolves ISIN + MIC pairs via OpenFIGI v3 while preserving strict 1:N separation
 * between Share Class FIGI (canonical company) and Venue FIGI (exchange listing).
 */
export async function resolveOpenFigiBatch(
  jobs: OpenFigiJob[],
  options: OpenFigiClientOptions = {},
): Promise<{ entities: ResolvedFigiEntity[]; batchesSent: number }> {
  const fetchFn = options.fetchImpl ?? fetch;
  const entities: ResolvedFigiEntity[] = [];
  let batchesSent = 0;

  for (let i = 0; i < jobs.length; i += MAX_JOBS_PER_BATCH) {
    const chunk = jobs.slice(i, i + MAX_JOBS_PER_BATCH);
    batchesSent += 1;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (options.apiKey) {
      headers['X-OPENFIGI-APIKEY'] = options.apiKey;
    }

    const res = await fetchFn(OPENFIGI_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(chunk),
    });

    if (res.status === 429) {
      const retryAfter = res.headers.get('retry-after') ?? '60';
      throw new Error(`OpenFIGI rate limited (429). Retry after ${retryAfter}s.`);
    }
    if (!res.ok) {
      throw new Error(`OpenFIGI request failed with status ${res.status}`);
    }

    const payload = (await res.json()) as Array<{
      data?: Array<{
        figi: string;
        compositeFIGI?: string;
        shareClassFIGI?: string;
        ticker?: string;
        name?: string;
        exchCode?: string;
      }>;
    }>;

    payload.forEach((item, idx) => {
      const match = item.data?.[0];
      if (!match || !match.shareClassFIGI) return;
      entities.push({
        isin: chunk[idx].idValue,
        shareClassFigi: match.shareClassFIGI,
        compositeFigi: match.compositeFIGI ?? match.figi,
        venueFigi: match.figi,
        ticker: match.ticker ?? '',
        micCode: chunk[idx].micCode ?? match.exchCode ?? '',
        name: match.name ?? '',
      });
    });
  }

  return { entities, batchesSent };
}

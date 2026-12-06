import { enforceEuDsmSnippet, type SanitizedEuDsmArticle } from '@/shared/compliance';

export interface MarketauxRawItem {
  uuid: string;
  title: string;
  description?: string;
  snippet?: string;
  url: string;
  source: string;
  language?: string;
  published_at: string;
  entities?: Array<{ symbol: string; exchange?: string; sentiment_score?: number }>;
}

export interface MarketauxSanitizedItem extends SanitizedEuDsmArticle {
  externalId: string;
  symbols: string[];
}

/**
 * Polls Marketaux /v1/news/all and strictly enforces EU DSM Art. 15:
 * ONLY title, <=240 char snippet, canonical outbound link, domain, language, and publishedAt are persisted.
 */
export async function fetchMarketauxNews(
  apiKey: string,
  symbols: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<MarketauxSanitizedItem[]> {
  const joined = symbols.slice(0, 20).join(',');
  const url = `https://api.marketaux.com/v1/news/all?must_have_entities=true&symbols=${encodeURIComponent(joined)}&api_token=${encodeURIComponent(apiKey)}`;
  const res = await fetchImpl(url);
  if (!res.ok) {
    throw new Error(`Marketaux API failed with HTTP ${res.status}`);
  }
  const payload = (await res.json()) as { data?: MarketauxRawItem[] };
  return (payload.data ?? []).map((item) => {
    const sanitized = enforceEuDsmSnippet({
      title: item.title,
      shortSnippet: item.snippet ?? item.description ?? '',
      canonicalUrl: item.url,
      sourceDomain: item.source,
      language: item.language ?? 'en',
      publishedAt: item.published_at,
    });
    return {
      ...sanitized,
      externalId: item.uuid,
      symbols: (item.entities ?? []).map((e) => e.symbol),
    };
  });
}

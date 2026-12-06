export const EDINET_VALUE_CATALYST_DOC_CODES = [
  '120', // Annual Securities Report (有価証券報告書)
  '160', // Semi-Annual Report
  '180', // Extraordinary Report
  '220', // Monthly Share Buyback Status Report (自己株券買付状況報告書)
  '240', // Tender Offer Registration
  '270', // Tender Offer Report
  '350', // Large Shareholding Report >5% (大量保有報告書)
  '360', // Large Shareholding Amendment
] as const;

const PRIORITY_CODES = new Set<string>(EDINET_VALUE_CATALYST_DOC_CODES);

export interface EdinetRawDocument {
  docID: string;
  secCode: string | null;
  filerName: string;
  docTypeCode: string;
  docDescription: string;
  submitDateTime: string;
}

export interface NormalizedEdinetFiling {
  docId: string;
  xtksTicker: string;
  filerName: string;
  docCode: string;
  description: string;
  submittedAt: string;
  sourceUrl: string;
}

/**
 * Japan FSA EDINET 5-digit secCode (e.g., "72030") maps to 4-digit Tokyo SE ticker ("7203").
 */
export function mapEdinetSecCodeToXtksTicker(secCode: string | null | undefined): string | null {
  if (!secCode) return null;
  const trimmed = secCode.trim();
  if (trimmed.length < 4) return null;
  return trimmed.slice(0, 4);
}

export function filterEdinetValueFilings(
  docs: EdinetRawDocument[],
  universeXtksTickers: Set<string>,
): NormalizedEdinetFiling[] {
  const results: NormalizedEdinetFiling[] = [];
  for (const doc of docs) {
    const ticker = mapEdinetSecCodeToXtksTicker(doc.secCode);
    if (!ticker || !universeXtksTickers.has(ticker)) continue;
    if (!PRIORITY_CODES.has(doc.docTypeCode)) continue;

    results.push({
      docId: doc.docID,
      xtksTicker: ticker,
      filerName: doc.filerName,
      docCode: doc.docTypeCode,
      description: doc.docDescription,
      submittedAt: doc.submitDateTime,
      sourceUrl: `https://disclosure2.edinet-fsa.go.jp/WZEK0040.aspx?${ticker}`,
    });
  }
  return results;
}

export async function fetchJapanEdinetDocuments(
  dateYyyyMmDd: string,
  subscriptionKey: string,
  universeXtksTickers: Set<string>,
  fetchImpl: typeof fetch = fetch,
): Promise<NormalizedEdinetFiling[]> {
  const url = `https://api.edinet-fsa.go.jp/api/v2/documents.json?date=${encodeURIComponent(dateYyyyMmDd)}&type=2&Subscription-Key=${encodeURIComponent(subscriptionKey)}`;
  const res = await fetchImpl(url);
  if (!res.ok) {
    throw new Error(`Japan EDINET v2 HTTP ${res.status}`);
  }
  const payload = (await res.json()) as { results?: EdinetRawDocument[] };
  return filterEdinetValueFilings(payload.results ?? [], universeXtksTickers);
}

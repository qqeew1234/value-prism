import { EMBEDDING_MODEL } from '@/shared/model-policy';
import type { CacheStore } from '@/worker/lib/cache';
import { validateModel, withModelCascade, type GeminiClients } from './client';

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Tier 4: Generates dense semantic embeddings using gemini-embedding-2.
 * Dedicated-model task (no cascade); quota/API failure degrades to the hash vector.
 */
export async function embedText(
  text: string,
  clients: GeminiClients | null,
  cache?: CacheStore | null,
): Promise<number[]> {
  const model = validateModel(EMBEDDING_MODEL);

  if (clients) {
    try {
      const { result: res } = await withModelCascade(
        [model],
        async (m) =>
          clients.v1.models.embedContent({
            model: m,
            contents: text,
          }),
        { cache },
      );
      const values = res.embeddings?.[0]?.values;
      if (values && values.length > 0) return values;
    } catch {
      // Quota exhausted or API failure: deterministic hash fallback below.
    }
  }

  // Deterministic lightweight fallback vector (32 dims) for offline tests
  const vec = new Array<number>(32).fill(0);
  const tokens = text.toLowerCase().split(/\W+/).filter(Boolean);
  for (const tok of tokens) {
    let h = 0;
    for (let i = 0; i < tok.length; i += 1) h = (h * 31 + tok.charCodeAt(i)) >>> 0;
    vec[h % 32] += 1;
  }
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

export interface ClusterCandidate {
  id: string;
  publishedAtMs: number;
  embedding: number[];
}

/**
 * Merges duplicate multilingual news articles within a 48-hour rolling window
 * when cosine similarity >= 0.86 into a single NewsEventCluster.
 */
export function clusterNewsEvents(
  items: ClusterCandidate[],
  windowHours = 48,
  threshold = 0.86,
): Array<{ representativeId: string; memberIds: string[] }> {
  const sorted = [...items].sort((a, b) => a.publishedAtMs - b.publishedAtMs);
  const windowMs = windowHours * 3_600_000;
  const clusters: Array<{ representative: ClusterCandidate; memberIds: string[] }> = [];

  for (const item of sorted) {
    let matched = false;
    for (const cluster of clusters) {
      const withinWindow = Math.abs(item.publishedAtMs - cluster.representative.publishedAtMs) <= windowMs;
      if (withinWindow && cosineSimilarity(item.embedding, cluster.representative.embedding) >= threshold) {
        cluster.memberIds.push(item.id);
        matched = true;
        break;
      }
    }
    if (!matched) {
      clusters.push({ representative: item, memberIds: [item.id] });
    }
  }

  return clusters.map((c) => ({
    representativeId: c.representative.id,
    memberIds: c.memberIds,
  }));
}

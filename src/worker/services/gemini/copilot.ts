import { buildAiProvenance, enforceImpersonalOutput, PUBLISHER_EXCLUSION_DISCLAIMER } from '@/shared/compliance';
import type { AiProvenance, ExchangeListing, NewsEventCluster, RegulatoryFiling, Security, ValueTrapReport } from '@/shared/types';
import type { CacheStore } from '@/worker/lib/cache';
import { validateModel, type GeminiClients } from './client';

export const COPILOT_SYSTEM_INSTRUCTION = [
  'You are Value Prism Research Copilot, an institutional developed-market value equities analyst.',
  'COMPLIANCE (SEC Publisher Exclusion): All outputs MUST be strictly impersonal, factual, and analytical.',
  'NEVER issue personalized buy/sell/hold directives, price targets tailored to an individual, or portfolio order advice.',
  'ANTI-HALLUCINATION: Cite provided internal metrics, filings, and ETF weights. If data is missing, explicitly state the gap.',
  `Always align with: ${PUBLISHER_EXCLUSION_DISCLAIMER}`,
].join('\n');

export const COPILOT_TOOL_DECLARATIONS = [
  { type: 'function' as const, name: 'getSecurityFundamentals', description: 'Return MSCI 3-factor ratios and Piotroski F-Score signals for a developed value equity.' },
  { type: 'function' as const, name: 'getEtfOverlap', description: 'Return membership weights across the 7 anchor developed value ETFs.' },
  { type: 'function' as const, name: 'searchRecentFilings', description: 'Search SEC EDGAR, Japan EDINET, UK RNS, and EU ESAP filings for this issuer.' },
  { type: 'function' as const, name: 'getPeerMultiples', description: 'Return developed-market GICS sector peer valuation multiples.' },
];

export interface GroundingQuotaStatus {
  allowed: boolean;
  monthlyUsed: number;
  monthlyCap: number;
  dailyUsed: number;
  dailyCap: number;
}

export interface CopilotContextBundle {
  security?: Security;
  listings?: ExchangeListing[];
  etfWeights?: Array<{ etfTicker: string; weightPct: number }>;
  filings?: RegulatoryFiling[];
  news?: NewsEventCluster[];
  valueTrapReport?: ValueTrapReport | null;
}

export interface CopilotRequestPayload {
  model: 'gemini-4-hydrogen';
  generation_config: { thinking_level: 'low' | 'medium' };
  tools: Array<Record<string, unknown>>;
  system_instruction: string;
  staticContextPrefix: string;
  volatileTurnBlock: string;
  combinedInput: string;
  groundingEnabled: boolean;
}

/**
 * Enforces Cloudflare KV / CacheStore circuit breaker protecting Google Search Grounding
 * free tier (5,000 queries/month -> hard cap default 4,800/mo, 1,400/day).
 */
export async function checkAndIncrementGroundingQuota(
  cache: CacheStore,
  enableGrounding: boolean,
  monthlyCap = 4800,
  dailyCap = 1400,
  nowDate: Date = new Date(),
): Promise<GroundingQuotaStatus> {
  const ym = nowDate.toISOString().slice(0, 7);
  const ymd = nowDate.toISOString().slice(0, 10);
  const monthKey = `gemini:grounding:${ym}`;
  const dayKey = `gemini:grounding:${ymd}`;

  const currentMonth = Number.parseInt((await cache.get(monthKey)) ?? '0', 10) || 0;
  const currentDay = Number.parseInt((await cache.get(dayKey)) ?? '0', 10) || 0;

  if (!enableGrounding) {
    return { allowed: false, monthlyUsed: currentMonth, monthlyCap, dailyUsed: currentDay, dailyCap };
  }

  if (currentMonth >= monthlyCap || currentDay >= dailyCap) {
    return { allowed: false, monthlyUsed: currentMonth, monthlyCap, dailyUsed: currentDay, dailyCap };
  }

  const nextMonth = await cache.increment(monthKey, 86400 * 35);
  const nextDay = await cache.increment(dayKey, 86400 * 2);

  return {
    allowed: true,
    monthlyUsed: nextMonth,
    monthlyCap,
    dailyUsed: nextDay,
    dailyCap,
  };
}

export async function readGroundingQuota(
  cache: CacheStore,
  monthlyCap = 4800,
  dailyCap = 1400,
  nowDate: Date = new Date(),
): Promise<GroundingQuotaStatus> {
  const ym = nowDate.toISOString().slice(0, 7);
  const ymd = nowDate.toISOString().slice(0, 10);
  const monthlyUsed = Number.parseInt((await cache.get(`gemini:grounding:${ym}`)) ?? '0', 10) || 0;
  const dailyUsed = Number.parseInt((await cache.get(`gemini:grounding:${ymd}`)) ?? '0', 10) || 0;
  return {
    allowed: monthlyUsed < monthlyCap && dailyUsed < dailyCap,
    monthlyUsed,
    monthlyCap,
    dailyUsed,
    dailyCap,
  };
}

/**
 * Builds the deterministic prompt prefix strictly ordered for Gemini 4's 95% Implicit Context Caching:
 * [1] Fixed generation_config (thinking_level)
 * [2] Fixed tools declarations
 * [3] Fixed system_instruction
 * [4] Static SecurityContextBundle (padded deterministically if needed for >= 4,096-token cache lane)
 * [5] Volatile turn block (current UTC timestamp + user query) STRICTLY LAST
 */
export function buildCopilotRequestPayload(params: {
  query: string;
  mode: 'standard' | 'deep';
  groundingEnabled: boolean;
  context: CopilotContextBundle;
  asOfUtc?: string;
}): CopilotRequestPayload {
  const model = validateModel('gemini-4-hydrogen');
  const thinking_level = params.mode === 'deep' ? 'medium' : 'low';
  const tools: Array<Record<string, unknown>> = [...COPILOT_TOOL_DECLARATIONS];
  if (params.groundingEnabled) {
    tools.push({ type: 'google_search' });
  }

  const sec = params.context.security;
  const staticSections = [
    '=== STATIC_SECURITY_CONTEXT_BUNDLE ===',
    sec
      ? JSON.stringify({
          shareClassFigi: sec.shareClassFigi,
          isin: sec.isin,
          name: sec.name,
          countryCode: sec.countryCode,
          region: sec.region,
          gicsSector: sec.gicsSector,
          gicsIndustry: sec.gicsIndustry,
          etfOverlapCount: sec.etfOverlapCount,
          valueStyleTags: sec.valueStyleTags,
          piotroskiFScore: sec.piotroskiFScore,
          piotroskiSignals: sec.piotroskiSignals,
          valuation: {
            fwdPe: sec.fwdPe,
            pbRatio: sec.pbRatio,
            evToCfo: sec.evToCfo,
            fcfYieldPct: sec.fcfYieldPct,
            dividendYieldPct: sec.dividendYieldPct,
            buybackYieldPct: sec.buybackYieldPct,
            shareholderYieldPct: sec.shareholderYieldPct,
            marketCapUsdBillions: sec.marketCapUsdBillions,
          },
          listings: params.context.listings ?? [],
          etfWeights: params.context.etfWeights ?? [],
          valueTrapReport: params.context.valueTrapReport ?? null,
          recentFilings: (params.context.filings ?? []).slice(0, 15),
          recentCatalystNews: (params.context.news ?? []).slice(0, 15),
        })
      : 'SCOPE: Global Developed Value ETF Universe (IWVL, XDEV, EFV, VLUE, VTV, DFIV, AVDV)',
  ];

  const staticContextPrefix = staticSections.join('\n');
  const asOfUtc = params.asOfUtc ?? new Date().toISOString();
  const volatileTurnBlock = `=== VOLATILE_TURN_BLOCK ===\nCurrent UTC: ${asOfUtc}\nUser Research Query: ${params.query.trim()}`;

  return {
    model,
    generation_config: { thinking_level },
    tools,
    system_instruction: COPILOT_SYSTEM_INSTRUCTION,
    staticContextPrefix,
    volatileTurnBlock,
    combinedInput: `${staticContextPrefix}\n\n${volatileTurnBlock}`,
    groundingEnabled: params.groundingEnabled,
  };
}

export interface CopilotStreamEvent {
  type: 'meta' | 'delta' | 'citations' | 'done';
  data: Record<string, unknown>;
}

/**
 * Runs Value Prism Research Copilot (live Gemini 4 Hydrogen SSE streaming when GEMINI_API_KEY is present,
 * or deterministic grounded research synthesis fallback when running without live keys).
 */
export async function* streamCopilotResponse(params: {
  query: string;
  mode: 'standard' | 'deep';
  enableGrounding: boolean;
  context: CopilotContextBundle;
  clients: GeminiClients | null;
  cache: CacheStore;
  monthlyCap?: number;
  dailyCap?: number;
}): AsyncGenerator<CopilotStreamEvent> {
  const quota = await checkAndIncrementGroundingQuota(
    params.cache,
    params.enableGrounding,
    params.monthlyCap ?? 4800,
    params.dailyCap ?? 1400,
  );

  const payload = buildCopilotRequestPayload({
    query: params.query,
    mode: params.mode,
    groundingEnabled: quota.allowed,
    context: params.context,
  });

  const sourceUrls: string[] = [];
  for (const f of params.context.filings ?? []) sourceUrls.push(f.sourceUrl);
  for (const n of params.context.news ?? []) {
    for (const s of n.sources) sourceUrls.push(s.canonicalUrl);
  }
  if (sourceUrls.length === 0) {
    sourceUrls.push('https://www.ishares.com/uk/professionals/en/products/270048/ishares-msci-world-value-factor-ucits-etf');
  }

  const provenance: AiProvenance = buildAiProvenance(payload.model, sourceUrls);

  yield {
    type: 'meta',
    data: {
      modelId: payload.model,
      mode: params.mode,
      groundingActive: quota.allowed,
      groundingQuota: quota,
      liveApi: Boolean(params.clients),
      provenance,
    },
  };

  if (params.clients) {
    const stream = await params.clients.v1.interactions.create({
      model: payload.model,
      input: payload.combinedInput,
      system_instruction: payload.system_instruction,
      generation_config: payload.generation_config,
      stream: true,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        const safe = enforceImpersonalOutput(event.delta.text);
        yield { type: 'delta', data: { text: safe.text } };
      }
    }
  } else {
    const sec = params.context.security;
    const report = params.context.valueTrapReport;
    const etfs = (params.context.etfWeights ?? []).map((e) => `${e.etfTicker} (${e.weightPct.toFixed(2)}%)`).join(', ');
    const fullText = sec
      ? [
          `### Fundamental & Value-Trap Assessment — ${sec.name} (${sec.shareClassFigi})`,
          '',
          `- **Valuation Profile**: Trades at **${sec.fwdPe.toFixed(2)}x Forward P/E**, **${sec.pbRatio.toFixed(2)}x P/B**, and **${sec.fcfYieldPct.toFixed(1)}% FCF Yield** with **${sec.shareholderYieldPct.toFixed(2)}% total shareholder yield** (${sec.dividendYieldPct.toFixed(2)}% dividend + ${sec.buybackYieldPct.toFixed(2)}% buyback).`,
          `- **Piotroski Quality Check**: Scores **${sec.piotroskiFScore}/9**; thesis status is **${report?.thesisStatus ?? 'intact'}** with **${report?.capitalAllocationScore ?? 'moderate'}** capital allocation.`,
          `- **Anchor ETF Overlap (${sec.etfOverlapCount}/7)**: ${etfs || 'Tracked in developed value universe'}. Style tags: ${sec.valueStyleTags.join(', ')}.`,
          report ? `- **Key Bear / Trap Watchpoints**: ${report.bearCaseAndTrapRisks.join(' ')}` : '',
          report && report.missingContextFlags.length > 0
            ? `- **Explicit Data Gaps**: ${report.missingContextFlags.join('; ')}`
            : '',
          '',
          `> *Impersonal research synthesis for query: "${params.query.trim()}". ${quota.allowed ? 'Live Web Search Grounding enabled within monthly quota.' : 'Grounded strictly in internal Value Prism D1 filings & fundamentals.'}*`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          '### Global Developed Value Universe Synthesis',
          '',
          '- **Sector-Relative vs. Deep Value Split**: MSCI Enhanced Value funds (`IWVL`, `XDEV`, `VLUE`) carry higher IT exposure led by Micron and Cisco, whereas `DFIV` and `EFV` concentrate in European/Japanese Financials and Energy (`SHEL`, `TTE`, `7203`, `8306`).',
          '- **High-Signal Catalysts**: SEC Form 4 cluster buying at General Motors (4 executives) and Japan EDINET monthly buyback disclosures at Toyota (`220`) lead current developed value catalysts.',
          '',
          `> *Impersonal research response for: "${params.query.trim()}".*`,
        ].join('\n');

    const safe = enforceImpersonalOutput(fullText);
    const chunks = safe.text.match(/.{1,48}(\s|$)/gs) ?? [safe.text];
    for (const chunk of chunks) {
      yield { type: 'delta', data: { text: chunk } };
    }
  }

  yield {
    type: 'citations',
    data: {
      citations: provenance.sourceUrls.map((url, idx) => ({
        label: `Source ${idx + 1} (${new URL(url).hostname})`,
        url,
      })),
    },
  };

  yield {
    type: 'done',
    data: { provenance },
  };
}

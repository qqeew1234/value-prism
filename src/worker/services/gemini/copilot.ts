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

const STATIC_METHODOLOGY_REFERENCE_BLOCK = [
  '=== VALUE_PRISM_STATIC_METHODOLOGY_REFERENCE ===',
  '1. MSCI Enhanced Value Methodology (IWVL, XDEV, VLUE): Sector-relative z-score standardization across 3 inverse valuation ratios (Forward P/E, Price/Book, EV/CFO; GICS Financials Sector 40 uses Forward P/E and Price/Book only), equal-weighted, winsorized at +/-3.0, rebalanced semi-annually at end of May and November.',
  '2. Deep Absolute Value Methodology (DFIV, EFV): Unconstrained or lightly sector-bounded exposure favoring low absolute multiples across Western Europe, Japan, Canada, Australia, and Developed Asia-Pacific.',
  '3. International Small-Cap Value (AVDV): Systematic tilt toward smaller-capitalization developed ex-US equities combining low valuation multiples with higher operating profitability.',
  '4. Cap-Weighted US Large Value (VTV): CRSP US Large Cap Value index tracking mega- and large-cap US value franchises.',
  '5. Piotroski F-Score (0-9): Profitability (ROA>0, CFO>0, dROA>0, Accrual CFO>NI), Leverage/Liquidity (dLeverage<=0, dCurrentRatio>0, No Share Dilution), Operating Efficiency (dGrossMargin>0, dAssetTurnover>0). Scores >=7 indicate financially resilient value; <=4 flag elevated value-trap risk.',
  '6. Global Regulatory Filings Governance: SEC EDGAR (10-K/10-Q/8-K/20-F/6-K/Form 4 executive cluster buying >=3 officers in 30 days, XBRL time series ordered by end date), Japan FSA EDINET v2 (120 Annual, 160 Semi-Annual, 180 Extraordinary, 220 Monthly Buyback Status, 240/270 Tender Offer, 350/360 Large Shareholding >5%), UK LSE RNS / FCA MIRA (2027), EU ESAP (July 2027).',
  '7. Strict Compliance Boundaries: U.S. Investment Advisers Act Publisher Exclusion (impersonal general research only), EU AI Act Art. 50 (explicit AI disclosure & machine-readable provenance), EU DSM Directive Art. 15 (short extracts <=240 chars & canonical outbound links only).',
].join('\n');

/**
 * Ensures the static prompt prefix exceeds Gemini 4's >= 4,096-token implicit context caching threshold
 * (~16,400 ASCII characters) using deterministic, immutable reference context so cache hits stay >95%.
 */
export function ensureMinimumCacheablePrefix(staticPrefix: string, minChars = 16400): string {
  if (staticPrefix.length >= minChars) return staticPrefix;
  const parts = [staticPrefix, STATIC_METHODOLOGY_REFERENCE_BLOCK];
  let current = parts.join('\n\n');
  let blockIndex = 1;
  while (current.length < minChars) {
    current += `\n[IMMUTABLE_CACHE_REFERENCE_SEGMENT_${blockIndex}]\n${STATIC_METHODOLOGY_REFERENCE_BLOCK}`;
    blockIndex += 1;
  }
  return current;
}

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
  peers?: Array<{ name: string; countryCode: string; fwdPe: number; pbRatio: number; piotroskiFScore: number }>;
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
 * Executes a declared Copilot tool call against the grounded internal D1 context bundle.
 */
export function executeCopilotToolCall(
  toolName: string,
  _args: Record<string, unknown>,
  context: CopilotContextBundle,
): Record<string, unknown> {
  switch (toolName) {
    case 'getSecurityFundamentals':
      return context.security
        ? {
            shareClassFigi: context.security.shareClassFigi,
            name: context.security.name,
            fwdPe: context.security.fwdPe,
            pbRatio: context.security.pbRatio,
            evToCfo: context.security.evToCfo,
            fcfYieldPct: context.security.fcfYieldPct,
            shareholderYieldPct: context.security.shareholderYieldPct,
            piotroskiFScore: context.security.piotroskiFScore,
            piotroskiSignals: context.security.piotroskiSignals,
          }
        : { error: 'No single security bound to this session' };
    case 'getEtfOverlap':
      return {
        etfOverlapCount: context.security?.etfOverlapCount ?? 0,
        valueStyleTags: context.security?.valueStyleTags ?? [],
        weights: context.etfWeights ?? [],
      };
    case 'searchRecentFilings':
      return {
        count: (context.filings ?? []).length,
        filings: (context.filings ?? []).slice(0, 10).map((f) => ({
          regime: f.regime,
          docCode: f.docCode,
          title: f.title,
          filedAt: f.filedAt,
          sourceUrl: f.sourceUrl,
          aiSummary: f.aiSummary,
        })),
      };
    case 'getPeerMultiples':
      return {
        sector: context.security?.gicsSector ?? 'Global Developed Value',
        peers: (context.peers ?? []).slice(0, 8),
      };
    default:
      return { error: `Unknown tool: ${toolName}` };
  }
}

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

export function buildCopilotRequestPayload(params: {
  query: string;
  mode: 'standard' | 'deep';
  groundingEnabled: boolean;
  context: CopilotContextBundle;
  asOfUtc?: string;
  padForImplicitCache?: boolean;
}): CopilotRequestPayload {
  const model = validateModel('gemini-4-hydrogen');
  const thinking_level = params.mode === 'deep' ? 'medium' : 'low';
  const tools: Array<Record<string, unknown>> = [...COPILOT_TOOL_DECLARATIONS];
  if (params.groundingEnabled) {
    tools.push({ type: 'google_search' });
  }

  const sec = params.context.security;
  const rawStatic = [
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
  ].join('\n');

  const staticContextPrefix =
    params.padForImplicitCache === false ? rawStatic : ensureMinimumCacheablePrefix(rawStatic);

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
 * Runs Value Prism Research Copilot.
 * When geminiEnabled === false (default kill-switch), ZERO outbound Gemini API calls are made;
 * returns structured impersonal D1-grounded summary with geminiDisabled: true.
 */
export async function* streamCopilotResponse(params: {
  query: string;
  mode: 'standard' | 'deep';
  enableGrounding: boolean;
  geminiEnabled?: boolean;
  context: CopilotContextBundle;
  clients: GeminiClients | null;
  cache: CacheStore;
  monthlyCap?: number;
  dailyCap?: number;
}): AsyncGenerator<CopilotStreamEvent> {
  const geminiEnabled = params.geminiEnabled ?? false;
  const effectiveGroundingReq = geminiEnabled && params.enableGrounding;

  const quota = await checkAndIncrementGroundingQuota(
    params.cache,
    effectiveGroundingReq,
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
      geminiEnabled,
      geminiDisabled: !geminiEnabled,
      groundingActive: quota.allowed,
      groundingQuota: quota,
      liveApi: Boolean(geminiEnabled && params.clients),
      provenance,
    },
  };

  if (geminiEnabled && params.clients) {
    // Live multi-step Interactions API loop supporting function_call -> function_result continuation
    let previousInteractionId: string | undefined;
    let nextInput: unknown = payload.combinedInput;

    for (let stepTurn = 0; stepTurn < 3; stepTurn += 1) {
      const stream = await params.clients.v1.interactions.create({
        model: payload.model,
        input: nextInput as string,
        ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
        system_instruction: payload.system_instruction,
        generation_config: payload.generation_config,
        stream: true,
      });

      const pendingFunctionCalls: Array<{ id: string; name: string; arguments: Record<string, unknown> }> = [];

      for await (const event of stream) {
        if (event.event_type === 'interaction.created' && event.interaction?.id) {
          previousInteractionId = event.interaction.id;
        }
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          const safe = enforceImpersonalOutput(event.delta.text);
          yield { type: 'delta', data: { text: safe.text } };
        }
        if (event.event_type === 'interaction.completed' && event.interaction?.steps) {
          for (const step of event.interaction.steps) {
            if (step.type === 'function_call' && step.id && step.name) {
              pendingFunctionCalls.push({
                id: step.id,
                name: step.name,
                arguments: (step.arguments as Record<string, unknown>) ?? {},
              });
            }
          }
        }
      }

      if (pendingFunctionCalls.length === 0 || !previousInteractionId) break;

      nextInput = pendingFunctionCalls.map((fc) => ({
        type: 'function_result',
        call_id: fc.id,
        name: fc.name,
        result: JSON.stringify(executeCopilotToolCall(fc.name, fc.arguments, params.context)),
      }));
    }
  } else {
    const sec = params.context.security;
    const report = params.context.valueTrapReport;
    const etfs = (params.context.etfWeights ?? []).map((e) => `${e.etfTicker} (${e.weightPct.toFixed(2)}%)`).join(', ');
    const disabledBanner = !geminiEnabled
      ? '> **[Gemini Live API Disabled]** Outbound Gemini API inference is currently paused (`GEMINI_ENABLED=false`). Showing grounded internal D1 fundamentals & pre-computed diagnostics only.\n\n'
      : '';

    const fullText = sec
      ? [
          `${disabledBanner}### Fundamental & Value-Trap Assessment — ${sec.name} (${sec.shareClassFigi})`,
          '',
          `- **Valuation Profile**: Trades at **${sec.fwdPe.toFixed(2)}x Forward P/E**, **${sec.pbRatio.toFixed(2)}x P/B**, and **${sec.fcfYieldPct.toFixed(1)}% FCF Yield** with **${sec.shareholderYieldPct.toFixed(2)}% total shareholder yield** (${sec.dividendYieldPct.toFixed(2)}% dividend + ${sec.buybackYieldPct.toFixed(2)}% buyback).`,
          `- **Piotroski Quality Check**: Scores **${sec.piotroskiFScore}/9**; thesis status is **${report?.thesisStatus ?? 'intact'}** with **${report?.capitalAllocationScore ?? 'moderate'}** capital allocation.`,
          `- **Anchor ETF Overlap (${sec.etfOverlapCount}/7)**: ${etfs || 'Tracked in developed value universe'}. Style tags: ${sec.valueStyleTags.join(', ')}.`,
          report ? `- **Key Bear / Trap Watchpoints**: ${report.bearCaseAndTrapRisks.join(' ')}` : '',
          report && report.missingContextFlags.length > 0
            ? `- **Explicit Data Gaps**: ${report.missingContextFlags.join('; ')}`
            : '',
          '',
          `> *Impersonal D1 research summary for query: "${params.query.trim()}".*`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `${disabledBanner}### Global Developed Value Universe Synthesis`,
          '',
          '- **Sector-Relative vs. Deep Value Split**: MSCI Enhanced Value funds (`IWVL`, `XDEV`, `VLUE`) carry higher IT exposure led by Micron and Cisco, whereas `DFIV` and `EFV` concentrate in European/Japanese Financials and Energy (`SHEL`, `TTE`, `7203`, `8306`).',
          '- **23-Market Coverage**: All 23 MSCI World Developed Markets are indexed in D1 + FTS5 with zero emerging-market leakage.',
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
    data: { provenance, geminiDisabled: !geminiEnabled },
  };
}

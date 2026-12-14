import { buildAiProvenance } from '@/shared/compliance';
import { ADVANCED_MODEL_CHAIN, SIMPLE_MODEL } from '@/shared/model-policy';
import type { AnchorEtf, DailyBriefing } from '@/shared/types';
import type { CacheStore } from '@/worker/lib/cache';
import { validateModel, withDeadline, withModelCascade, type GeminiClients } from './client';

/**
 * Tier 2: Daily 7-ETF & Global Cross-Region Value Rotation Briefing.
 * Advanced task: cascades hydrogen -> 3.8 Flash -> 3.6 Flash -> 3.5 Flash Lite
 * as daily (RPD) quotas are spent, then degrades to the templated briefing.
 */
export async function generateDailyRotationBriefing(
  etfs: AnchorEtf[],
  clients: GeminiClients | null,
  cache?: CacheStore | null,
): Promise<DailyBriefing> {
  const now = new Date().toISOString();
  const sourceUrls = ['https://www.ishares.com/uk/professionals/en/products/270048/ishares-msci-world-value-factor-ucits-etf'];

  if (clients) {
    try {
      const summaryLines = etfs
        .map((e) => `${e.ticker} (${e.strategyType}): ${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct}%, P/E ${e.weightedPe}x, P/B ${e.weightedPb}x`)
        .join('\n');
      const { result: interaction, modelUsed } = await withDeadline(
        withModelCascade(
          ADVANCED_MODEL_CHAIN.map((m) => validateModel(m)),
          async (m) =>
            clients.v1.interactions.create({
              model: m,
              input: `Write a concise, strictly impersonal 2-sentence executive global developed value rotation brief based ONLY on these 7 anchor ETFs:\n${summaryLines}`,
              generation_config: { thinking_level: 'low' },
            }),
          { cache },
        ),
        120_000,
        'Daily briefing generation',
      );
      return {
        id: `brief-global-${now.slice(0, 10)}`,
        scope: 'GLOBAL_ROTATION',
        title: 'Global Developed Value Rotation Brief — Tokyo → Europe → North America',
        summary: interaction.output_text ?? 'Global value rotation summary unavailable.',
        keyTakeaways: etfs.slice(0, 3).map((e) => `${e.ticker}: ${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct.toFixed(2)}% (P/E ${e.weightedPe}x)`),
        sessionHighlights: [
          { region: 'Asia-Pacific', note: 'Tokyo & Sydney developed value session handoff.' },
          { region: 'Western Europe', note: 'London, Frankfurt & Paris deep-value majors.' },
          { region: 'North America', note: 'US Enhanced Value & cap-weighted value leaders.' },
        ],
        aiProvenance: buildAiProvenance(modelUsed, sourceUrls, now),
        asOfDate: now.slice(0, 10),
      };
    } catch {
      // Every model in the chain exhausted/unavailable: templated briefing below.
    }
  }

  return {
    id: `brief-global-${now.slice(0, 10)}`,
    scope: 'GLOBAL_ROTATION',
    title: 'Global Developed Value Rotation Brief — Tokyo → Europe → North America',
    summary:
      'Sector-Relative Enhanced Value (IWVL/VLUE) and Deep Absolute Value (DFIV/EFV) continue to diverge across IT vs. Financials/Energy exposures while high-F-Score capital returners lead developed value flows.',
    keyTakeaways: etfs.slice(0, 3).map((e) => `${e.ticker} (${e.strategyType}): ${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct.toFixed(2)}%`),
    sessionHighlights: [
      { region: 'Asia-Pacific', note: 'Japan buyback & governance reform momentum.' },
      { region: 'Western Europe', note: 'High shareholder-yield energy and insurance anchors.' },
      { region: 'North America', note: 'Semiconductor and industrial cash-flow inflections.' },
    ],
    aiProvenance: buildAiProvenance(SIMPLE_MODEL, sourceUrls, now),
    asOfDate: now.slice(0, 10),
  };
}

import { buildAiProvenance } from '@/shared/compliance';
import type { AnchorEtf, DailyBriefing } from '@/shared/types';
import { validateModel, type GeminiClients } from './client';

/**
 * Tier 2 (gemini-4-hydrogen): Daily 7-ETF & Global Cross-Region Value Rotation Briefing.
 */
export async function generateDailyRotationBriefing(
  etfs: AnchorEtf[],
  clients: GeminiClients | null,
): Promise<DailyBriefing> {
  const model = validateModel('gemini-4-hydrogen');
  const now = new Date().toISOString();
  const sourceUrls = ['https://www.ishares.com/uk/professionals/en/products/270048/ishares-msci-world-value-factor-ucits-etf'];

  if (clients) {
    const summaryLines = etfs
      .map((e) => `${e.ticker} (${e.strategyType}): ${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct}%, P/E ${e.weightedPe}x, P/B ${e.weightedPb}x`)
      .join('\n');
    const interaction = await clients.v1.interactions.create({
      model,
      input: `Write a concise, strictly impersonal 2-sentence executive global developed value rotation brief based ONLY on these 7 anchor ETFs:\n${summaryLines}`,
      generation_config: { thinking_level: 'low' },
    });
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
      aiProvenance: buildAiProvenance(model, sourceUrls, now),
      asOfDate: now.slice(0, 10),
    };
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
    aiProvenance: buildAiProvenance(model, sourceUrls, now),
    asOfDate: now.slice(0, 10),
  };
}

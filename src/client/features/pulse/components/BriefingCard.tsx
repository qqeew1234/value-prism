import { TrendingUp } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { AiProvenanceBadge } from '@/client/components/compliance/AiProvenanceBadge';
import type { DailyBriefing } from '@/shared/types';

interface BriefingCardProps {
  briefing: DailyBriefing;
}

/**
 * Exact-match Korean renderings for the templated briefing strings (live
 * Gemini summaries are free-form English and pass through untranslated;
 * the briefing title and session notes are fixed templates, so they always
 * localize when the UI locale is KO).
 */
const KO_BRIEFING_TEXT: Record<string, string> = {
  'Global Developed Value Rotation Brief — Tokyo → Europe → North America':
    '글로벌 선진 가치주 로테이션 브리핑 — 도쿄 → 유럽 → 북미',
  'Sector-Relative Enhanced Value (IWVL/VLUE) and Deep Absolute Value (DFIV/EFV) continue to diverge across IT vs. Financials/Energy exposures while high-F-Score capital returners lead developed value flows.':
    '섹터 상대 인핸스드 밸류(IWVL/VLUE)와 딥 앱솔루트 밸류(DFIV/EFV)가 IT와 금융·에너지 노출에서 차별화를 이어가는 가운데, 높은 F-Score의 자본환원 기업이 선진 가치주 흐름을 주도하고 있습니다.',
  'Cross-regional developed value flows show clear divergence between Sector-Relative Enhanced Value (IWVL +0.84%, VLUE +1.12% led by Micron HBM4 momentum) and Deep Absolute Value (DFIV +0.91% supported by Shell buybacks and Japanese bank BOJ normalization). Value-trap screening remains critical in European cyclical chemicals and leveraged energy.':
    '지역별 선진 가치주 흐름은 섹터 상대 인핸스드 밸류(IWVL +0.84%, VLUE +1.12% — Micron HBM4 모멘텀 주도)와 딥 앱솔루트 밸류(DFIV +0.91% — Shell 자사주 매입과 일본 금융주 BOJ 정상화 지원) 사이에 뚜렷한 차이를 보이고 있습니다. 유럽 경기민감 화학주와 레버리지 에너지종목에서는 밸류트랩 스크리닝이 여전히 중요합니다.',
  'Tokyo & Sydney developed value session handoff.': '도쿄·시드니 선진 가치주 세션 인계 구간입니다.',
  'London, Frankfurt & Paris deep-value majors.': '런던·프랑크푸르트·파리 딥밸류 대형주가 주도합니다.',
  'US Enhanced Value & cap-weighted value leaders.': '미국 인핸스드 밸류와 시총가중 밸류 리더주가 주도합니다.',
  'Tokyo TSE value rallied on MUFG (+1.94%) and Toyota (+1.38%) buyback disclosures; BHP (+1.22%) lifted ASX Materials.':
    '도쿄 TSE는 MUFG(+1.94%)와 Toyota(+1.38%)의 자사주 매입 공시에 올랐고, BHP(+1.22%)가 ASX 소재주를 견인했습니다.',
  'LSE/Euronext energy majors (Shell +1.14%, TotalEnergies +0.76%) offset German cyclical drag (BASF -0.95%, Mercedes -0.78%).':
    'LSE·유로넥스트 에너지 대형주(Shell +1.14%, TotalEnergies +0.76%)가 독일 경기민감주 약세(BASF -0.95%, Mercedes -0.78%)를 상쇄했습니다.',
  'US Enhanced Value outperformed via Micron (+2.35%) and GM (+1.62%) insider cluster signal; JPM (+1.05%) led cap-weighted VTV.':
    '미국 인핸스드 밸류가 Micron(+2.35%)의 모멘텀과 GM(+1.62%) 내부자 클러스터 신호로 아웃퍼폼했고, JPM(+1.05%)이 시총가중 VTV를 주도했습니다.',
};

const KO_REGION_LABELS: Record<string, string> = {
  'Asia-Pacific': '아시아·태평양',
  'Western Europe': '서유럽',
  'North America': '북미',
};

export function BriefingCard({ briefing }: BriefingCardProps) {
  const { locale, t } = useI18n();
  const localize = (text: string) => (locale === 'ko' ? (KO_BRIEFING_TEXT[text] ?? text) : text);
  const regionLabel = (region: string) => (locale === 'ko' ? (KO_REGION_LABELS[region] ?? region) : region);

  return (
    <aside
      className="xl:col-span-4 rounded-xl border p-5 space-y-4"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div>
        <div className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--accent-ai)' }}>
          {t('pulse.briefing')}
        </div>
        <h2 className="text-base font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
          {localize(briefing.title)}
        </h2>
        {/* AI disclosure lives in the meta line under the title (EU AI Act Art. 50
            badge kept, just no longer squeezed beside the heading). */}
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <span className="text-[11px] font-mono-num tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            Gemini Brief · {briefing.asOfDate}
          </span>
          <AiProvenanceBadge provenance={briefing.aiProvenance} />
        </div>
      </div>

      <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
        {localize(briefing.summary)}
      </p>

      <ul className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
        {briefing.keyTakeaways.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <TrendingUp className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <div className="pt-3 border-t space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          {t('pulse.sessionHandoff')}
        </div>
        {briefing.sessionHighlights.map((s) => (
          <p key={s.region} className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            <span className="font-bold mr-1.5 whitespace-nowrap" style={{ color: 'var(--ink-primary)' }}>
              {regionLabel(s.region)}:
            </span>
            {localize(s.note)}
          </p>
        ))}
      </div>
    </aside>
  );
}

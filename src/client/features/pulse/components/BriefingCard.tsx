import { TrendingUp } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { AiProvenanceBadge } from '@/client/components/compliance/AiProvenanceBadge';
import type { DailyBriefing } from '@/shared/types';

interface BriefingCardProps {
  briefing: DailyBriefing;
}

export function BriefingCard({ briefing }: BriefingCardProps) {
  const { t } = useI18n();

  return (
    <aside
      className="xl:col-span-4 rounded-xl border p-5 space-y-4"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--accent-ai)' }}>
            {t('pulse.briefing')}
          </div>
          <h2 className="text-base font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
            {briefing.title}
          </h2>
        </div>
        <AiProvenanceBadge provenance={briefing.aiProvenance} />
      </div>

      <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
        {briefing.summary}
      </p>

      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          {t('pulse.sessionHandoff')}
        </div>
        {briefing.sessionHighlights.map((s) => (
          <div
            key={s.region}
            className="rounded-lg p-3 border text-xs leading-relaxed"
            style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
          >
            <span className="font-bold mr-1.5" style={{ color: 'var(--ink-primary)' }}>
              {s.region}:
            </span>
            {s.note}
          </div>
        ))}
      </div>

      <ul className="space-y-2 pt-2 border-t text-xs leading-relaxed" style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}>
        {briefing.keyTakeaways.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <TrendingUp className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

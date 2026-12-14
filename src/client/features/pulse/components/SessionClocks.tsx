import { Globe2 } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import type { ExchangeSessionStatus } from '@/shared/timezone';

interface SessionClocksProps {
  sessions: ExchangeSessionStatus[];
}

/**
 * One-line session status bar (compressed from the previous card grid):
 * city + local time + OPEN/CLOSED state on a single row so the universe
 * map starts higher on the first screen.
 */
export function SessionClocks({ sessions }: SessionClocksProps) {
  const { t } = useI18n();

  return (
    <section
      className="lg:col-span-6 rounded-xl border px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      aria-label={t('pulse.sessions')}
    >
      <span className="inline-flex items-center gap-1.5 shrink-0">
        <Globe2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
        <span className="text-[11px] font-bold uppercase tracking-wider whitespace-nowrap" style={{ color: 'var(--ink-secondary)' }}>
          {t('pulse.sessionsShort')}
        </span>
      </span>
      {sessions.map((ex) => {
        const isOpen = ex.status === 'OPEN';
        return (
          <span key={ex.mic} className="inline-flex items-center gap-1.5 whitespace-nowrap" title={`${ex.label} · ${ex.status}`}>
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ background: isOpen ? 'var(--positive)' : 'var(--border-default)' }}
              aria-hidden="true"
            />
            <span className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              {ex.city}
            </span>
            <span className="text-[11px] font-mono-num tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              {ex.label} {ex.localTime}
            </span>
            <span
              className="text-[10px] font-bold tracking-wide"
              style={{ color: isOpen ? 'var(--positive-ink)' : 'var(--ink-muted)' }}
            >
              {ex.status}
            </span>
          </span>
        );
      })}
    </section>
  );
}

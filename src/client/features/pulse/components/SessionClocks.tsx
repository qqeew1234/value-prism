import { Globe2 } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import type { ExchangeSessionStatus } from '@/shared/timezone';

interface SessionClocksProps {
  sessions: ExchangeSessionStatus[];
}

export function SessionClocks({ sessions }: SessionClocksProps) {
  const { t } = useI18n();

  return (
    <section
      className="rounded-xl border p-4"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex items-center gap-2 mb-3">
        <Globe2 className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
        <h1 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
          {t('pulse.sessions')}
        </h1>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {sessions.map((ex) => {
          const isOpen = ex.status === 'OPEN';
          return (
            <div
              key={ex.mic}
              className="rounded-lg border px-3 py-2.5 flex items-center justify-between"
              style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <div className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                  {ex.city}
                </div>
                <div className="text-[11px] font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                  {ex.label} · {ex.localTime}
                </div>
              </div>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide"
                style={{
                  background: isOpen ? 'var(--positive-soft)' : 'var(--bg-surface)',
                  color: isOpen ? 'var(--positive-ink)' : 'var(--ink-muted)',
                }}
              >
                {ex.status}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

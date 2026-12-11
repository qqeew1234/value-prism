import { ArrowRightLeft } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { FX_DISPLAY_CURRENCIES } from '../pulse.constants';
import type { PulseResponse } from '../pulse.types';

interface FxStripProps {
  fx: NonNullable<PulseResponse['fx']>;
}

export function FxStrip({ fx }: FxStripProps) {
  const { t } = useI18n();

  return (
    <section
      className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
        <ArrowRightLeft className="w-3.5 h-3.5" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
        <span>{t('pulse.fxStrip')}</span>
        <span className="font-mono-num font-normal text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          ({fx.asOfDate})
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num">
        {FX_DISPLAY_CURRENCIES.map((ccy) => {
          const rate = fx.rates[ccy];
          if (!rate) return null;
          return (
            <span
              key={ccy}
              className="px-2 py-1 rounded border"
              style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-primary)' }}
            >
              <span style={{ color: 'var(--ink-muted)' }}>USD/{ccy} </span>
              <strong>{rate >= 50 ? rate.toFixed(1) : rate.toFixed(3)}</strong>
            </span>
          );
        })}
      </div>
    </section>
  );
}

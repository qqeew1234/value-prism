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
      className="lg:col-span-6 rounded-xl border px-4 py-2 flex flex-wrap items-center gap-x-3 gap-y-1.5"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap" style={{ color: 'var(--ink-secondary)' }}>
        <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
        <span>{t('pulse.fxStrip')}</span>
        <span className="font-mono-num tabular-nums font-normal text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          ({fx.asOfDate})
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
        {FX_DISPLAY_CURRENCIES.map((ccy) => {
          const rate = fx.rates[ccy];
          if (!rate) return null;
          return (
            <span
              key={ccy}
              className="px-1.5 py-0.5 rounded border whitespace-nowrap"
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

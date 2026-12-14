import { Globe2, Layers } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { useTheme } from '@/client/lib/theme';
import type { EtfDetailResponse } from '../etfDetail.types';

interface ExposureBreakdownsProps {
  sectorBreakdown: EtfDetailResponse['sectorBreakdown'];
  countryBreakdown: EtfDetailResponse['countryBreakdown'];
}

export function ExposureBreakdowns({ sectorBreakdown, countryBreakdown }: ExposureBreakdownsProps) {
  const { t } = useI18n();
  const { theme } = useTheme();
  // Stitch screens: sector bars in charcoal, country bars in #3F3F46 (light) / #A1A1AA (dark).
  const countryBar = theme === 'dark' ? '#A1A1AA' : '#3F3F46';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <section
        className="rounded-xl border p-5 space-y-3"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4" style={{ color: 'var(--accent-charcoal)' }} aria-hidden="true" />
          <h2 className="text-sm font-bold">{t('etfDetail.sectorAllocation')}</h2>
        </div>
        <div className="space-y-2.5">
          {sectorBreakdown.map((s) => (
            <div key={s.sector} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>{s.sector}</span>
                <span className="font-mono-num font-bold">{s.weightPct.toFixed(1)}%</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-subtle)' }}>
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, s.weightPct)}%`, background: 'var(--accent-charcoal)' }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        className="rounded-xl border p-5 space-y-3"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center gap-2">
          <Globe2 className="w-4 h-4" style={{ color: 'var(--accent-charcoal)' }} aria-hidden="true" />
          <h2 className="text-sm font-bold">{t('etfDetail.countryExposure')} ({countryBreakdown.length} {t('etfDetail.markets')})</h2>
        </div>
        <div className="space-y-2.5">
          {countryBreakdown.slice(0, 8).map((c) => (
            <div key={c.countryCode} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  <span className="font-mono-num font-bold mr-1.5">{c.countryCode}</span>
                  {c.region} ({c.count})
                </span>
                <span className="font-mono-num font-bold">{c.weightPct.toFixed(1)}%</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-subtle)' }}>
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, c.weightPct)}%`, background: countryBar }} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

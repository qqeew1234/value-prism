import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import type { EtfDetailResponse } from '../etfDetail.types';

interface RebalancingEventsProps {
  ticker: string;
  diffs: EtfDetailResponse['rebalancingDiffs'];
}

export function RebalancingEvents({ ticker, diffs }: RebalancingEventsProps) {
  const { t } = useI18n();

  if (diffs.length === 0) return null;

  return (
    <section
      className="rounded-xl border p-5 space-y-3"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex items-center gap-2">
        <RefreshCw className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
        <h2 className="text-base font-bold">{ticker} {t('etfDetail.rebalancingEvents')}</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {diffs.map((d) => (
          <div key={d.id} className="rounded-lg border p-3.5 flex items-center justify-between" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}>
            <div>
              <Link to={`/stocks/${d.shareClassFigi}`} className="text-sm font-bold hover:underline">
                <span className="font-mono-num mr-1.5" style={{ color: 'var(--accent-blue)' }}>{d.primaryTicker}</span>
                {d.securityName}
              </Link>
              <div className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                {d.eventCycle} · {d.detectedDate} ({d.previousWeightPct.toFixed(2)}% → {d.newWeightPct.toFixed(2)}%)
              </div>
            </div>
            <span
              className="font-mono-num text-sm font-bold"
              style={{ color: d.weightDeltaPct >= 0 ? 'var(--positive)' : 'var(--negative)' }}
            >
              {d.weightDeltaPct >= 0 ? '+' : ''}
              {d.weightDeltaPct.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

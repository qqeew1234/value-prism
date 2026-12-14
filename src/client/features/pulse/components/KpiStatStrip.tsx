import { Link } from 'react-router-dom';
import { useI18n } from '@/client/lib/i18n';
import { useApiResource } from '@/client/lib/useApiResource';
import { formatPct } from '@/shared/currency';
import type { AnchorEtf } from '@/shared/types';
import type { ScreenerRow } from '@/worker/db/repository';

interface KpiStatStripProps {
  topGainer?: ScreenerRow;
  topDecliner?: ScreenerRow;
  topYielder?: ScreenerRow;
}

const cardStyle = {
  background: 'var(--bg-surface)',
  borderColor: 'var(--border-default)',
  boxShadow: 'var(--shadow-card)',
} as const;

const labelStyle = { color: 'var(--ink-muted)' } as const;

/**
 * 4-column KPI stat strip (Stitch "Command Center" redesign): anchor-ETF
 * breadth (replaces the old shell ticker ribbon on Pulse), top 1D gainer /
 * decliner, and the highest shareholder yielder. The three leader cards
 * come from usePulse's derived lists; breadth reuses the anchor-ETF
 * endpoint the ribbon previously consumed in AppShell.
 */
export function KpiStatStrip({ topGainer, topDecliner, topYielder }: KpiStatStripProps) {
  const { t } = useI18n();
  const { data: ribbonData } = useApiResource<{
    etfs?: Array<Pick<AnchorEtf, 'ticker' | 'priceUsd' | 'dayChangePct' | 'weightedPe'>>;
  }>('/api/anchor-etfs');
  const etfs = ribbonData?.etfs ?? [];
  const upCount = etfs.filter((etf) => etf.dayChangePct >= 0).length;

  const leaders = [
    {
      label: t('pulse.kpiTopGainer'),
      row: topGainer,
      metric: topGainer ? formatPct(topGainer.dayChangePct) : '—',
      metricColor: 'var(--positive)',
    },
    {
      label: t('pulse.kpiTopDecliner'),
      row: topDecliner,
      metric: topDecliner ? formatPct(topDecliner.dayChangePct) : '—',
      metricColor: 'var(--negative)',
    },
    {
      label: t('pulse.topYielders'),
      row: topYielder,
      metric: topYielder ? `${topYielder.shareholderYieldPct.toFixed(2)}%` : '—',
      metricColor: 'var(--positive)',
    },
  ];

  return (
    <section aria-label={t('pulse.kpiSectionLabel')} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* KPI 1: Anchor ETF Breadth */}
      <div className="rounded-xl border p-4 flex flex-col justify-between" style={cardStyle}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={labelStyle}>
            {t('pulse.kpiBreadth')}
          </span>
          <span
            className="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-full"
            style={{ background: 'var(--positive-soft)', color: 'var(--positive-ink)' }}
          >
            {etfs.length > 0 ? `${upCount}/7 ${t('pulse.kpiUp')}` : '—'}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {etfs.map((etf) => {
            const pos = etf.dayChangePct >= 0;
            return (
              <Link
                key={etf.ticker}
                to={`/etfs/${etf.ticker}`}
                className="inline-flex items-center gap-1 hover:opacity-80"
              >
                <span className="font-mono-num font-bold" style={{ color: 'var(--ink-primary)' }}>
                  {etf.ticker}
                </span>
                <span className="font-mono-num" style={{ color: 'var(--ink-secondary)' }}>
                  ${etf.priceUsd.toFixed(2)}
                </span>
                <span
                  className="font-mono-num font-semibold"
                  style={{ color: pos ? 'var(--positive)' : 'var(--negative)' }}
                >
                  {formatPct(etf.dayChangePct)}
                </span>
                <span className="font-mono-num text-[10px]" style={labelStyle}>
                  {etf.weightedPe.toFixed(1)}x
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* KPI 2-4: Top Gainer / Top Decliner / Highest Shareholder Yield */}
      {leaders.map((leader) =>
        leader.row ? (
          <Link
            key={leader.label}
            to={`/stocks/${leader.row.shareClassFigi}`}
            className="rounded-xl border p-4 flex flex-col justify-between hover:opacity-90 transition-opacity"
            style={cardStyle}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider" style={labelStyle}>
                {leader.label}
              </span>
              <span
                className="font-mono-num text-xs font-bold px-2 py-0.5 rounded"
                style={{ background: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' }}
              >
                {leader.row.primaryListing.localTicker} · {leader.row.countryCode}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-sm font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                {leader.row.name}
              </span>
              <span
                className="font-mono-num text-xl font-extrabold shrink-0"
                style={{ color: leader.metricColor }}
              >
                {leader.metric}
              </span>
            </div>
          </Link>
        ) : (
          <div key={leader.label} className="rounded-xl border p-4 flex flex-col justify-between" style={cardStyle}>
            <span className="text-[11px] font-bold uppercase tracking-wider" style={labelStyle}>
              {leader.label}
            </span>
            <div className="mt-2 font-mono-num text-xl font-extrabold" style={labelStyle}>
              —
            </div>
          </div>
        ),
      )}
    </section>
  );
}

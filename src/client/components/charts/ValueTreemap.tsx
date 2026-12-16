import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ScreenerRow } from '@/worker/db/repository';
import { useI18n } from '@/client/lib/i18n';
import { useTheme } from '@/client/lib/theme';
import { formatPct } from '@/shared/currency';

type GroupMode = 'region' | 'gicsSector';
type ColorMetric = 'dayChangePct' | 'fwdPe' | 'piotroskiFScore';

interface ValueTreemapProps {
  securities: ScreenerRow[];
}

interface TileColors {
  bg: string;
  border: string;
  ink: string;
  sub: string;
  metric?: string;
}

function getTileColors(row: ScreenerRow, metric: ColorMetric, isDark: boolean): TileColors {
  if (metric === 'dayChangePct') {
    // Three saturation bands per side so outsized movers are obvious at a glance;
    // the strongest band switches to white ink for contrast. Dark bands match
    // the Stitch Pulse dark screen (translucent zinc greens/reds).
    if (isDark) {
      if (row.dayChangePct >= 2)
        return { bg: 'rgba(21,128,61,0.85)', border: 'rgba(34,197,94,0.5)', ink: '#FFFFFF', sub: 'rgba(255,255,255,0.85)', metric: '#FFFFFF' };
      if (row.dayChangePct >= 0.5)
        return { bg: 'rgba(20,83,45,0.45)', border: 'rgba(34,197,94,0.35)', ink: '#86EFAC', sub: '#BBF7D0', metric: '#4ADE80' };
      if (row.dayChangePct > 0)
        return { bg: 'rgba(20,83,45,0.25)', border: 'rgba(34,197,94,0.25)', ink: '#86EFAC', sub: '#4ADE80', metric: '#4ADE80' };
      if (row.dayChangePct <= -2)
        return { bg: 'rgba(185,28,28,0.85)', border: 'rgba(239,68,68,0.5)', ink: '#FFFFFF', sub: 'rgba(255,255,255,0.85)', metric: '#FFFFFF' };
      if (row.dayChangePct <= -0.8)
        return { bg: 'rgba(127,29,29,0.45)', border: 'rgba(239,68,68,0.35)', ink: '#FCA5A5', sub: '#F87171', metric: '#F87171' };
      return { bg: 'rgba(127,29,29,0.25)', border: 'rgba(239,68,68,0.25)', ink: '#FCA5A5', sub: '#F87171', metric: '#F87171' };
    }
    if (row.dayChangePct >= 2) return { bg: '#15803D', border: '#14532D', ink: '#FFFFFF', sub: 'rgba(255,255,255,0.85)' };
    if (row.dayChangePct >= 0.5) return { bg: '#86EFAC', border: '#4ADE80', ink: '#14532D', sub: '#166534' };
    if (row.dayChangePct > 0) return { bg: '#F0FDF4', border: '#BBF7D0', ink: '#166534', sub: '#15803D' };
    if (row.dayChangePct <= -2) return { bg: '#B91C1C', border: '#7F1D1D', ink: '#FFFFFF', sub: 'rgba(255,255,255,0.85)' };
    if (row.dayChangePct <= -0.8) return { bg: '#FCA5A5', border: '#F87171', ink: '#7F1D1D', sub: '#991B1B' };
    return { bg: '#FEF2F2', border: '#FECACA', ink: '#991B1B', sub: '#B91C1C' };
  }
  if (metric === 'fwdPe') {
    if (row.fwdPe <= 9.0) return { bg: '#DBEAFE', border: '#93C5FD', ink: '#1E3A8A', sub: '#1D4ED8' };
    if (row.fwdPe <= 13.0) return { bg: '#EFF6FF', border: '#BFDBFE', ink: '#1E40AF', sub: '#2563EB' };
    return { bg: '#F1F5F9', border: '#CBD5E1', ink: '#0F172A', sub: '#475569' };
  }
  // piotroskiFScore
  if (row.piotroskiFScore >= 8) return { bg: '#DCFCE7', border: '#86EFAC', ink: '#14532D', sub: '#166534' };
  if (row.piotroskiFScore >= 6) return { bg: '#EFF6FF', border: '#BFDBFE', ink: '#1E3A8A', sub: '#1D4ED8' };
  return { bg: '#FEF3C7', border: '#FCD34D', ink: '#78350F', sub: '#92400E' };
}

export function ValueTreemap({ securities }: ValueTreemapProps) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const navigate = useNavigate();
  const [groupBy, setGroupBy] = useState<GroupMode>('region');
  const [metric, setMetric] = useState<ColorMetric>('dayChangePct');

  const groups = new Map<string, ScreenerRow[]>();
  for (const s of securities) {
    const key = groupBy === 'region' ? s.region : s.gicsSector;
    const list = groups.get(key) ?? [];
    list.push(s);
    groups.set(key, list);
  }

  const orderedGroups = Array.from(groups.entries()).sort((a, b) => {
    const sumA = a[1].reduce((acc, s) => acc + s.marketCapUsdBillions, 0);
    const sumB = b[1].reduce((acc, s) => acc + s.marketCapUsdBillions, 0);
    return sumB - sumA;
  });

  return (
    <div
      className="rounded-xl border p-5"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-default)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider mb-0.5" style={{ color: 'var(--ink-muted)' }}>
            {t('pulse.treemapEyebrow')}
          </div>
          <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
            {t('pulse.treemap')}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {t('pulse.treemapSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border p-0.5 text-xs" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface-subtle)' }}>
            <button
              type="button"
              aria-pressed={groupBy === 'region'}
              onClick={() => setGroupBy('region')}
              className="px-2.5 py-1 rounded-md font-medium cursor-pointer"
              style={{
                background: groupBy === 'region' ? 'var(--bg-surface)' : 'transparent',
                color: groupBy === 'region' ? 'var(--accent-blue)' : 'var(--ink-muted)',
              }}
            >
              {t('pulse.treemapByRegion')}
            </button>
            <button
              type="button"
              aria-pressed={groupBy === 'gicsSector'}
              onClick={() => setGroupBy('gicsSector')}
              className="px-2.5 py-1 rounded-md font-medium cursor-pointer"
              style={{
                background: groupBy === 'gicsSector' ? 'var(--bg-surface)' : 'transparent',
                color: groupBy === 'gicsSector' ? 'var(--accent-blue)' : 'var(--ink-muted)',
              }}
            >
              {t('pulse.treemapBySector')}
            </button>
          </div>

          <div className="inline-flex rounded-lg border p-0.5 text-xs" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface-subtle)' }}>
            {(
              [
                ['dayChangePct', t('pulse.metric1d')],
                ['fwdPe', t('pulse.metricFwdPe')],
                ['piotroskiFScore', t('pulse.metricFScore')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={metric === id}
                onClick={() => setMetric(id)}
                className="px-2.5 py-1 rounded-md font-medium cursor-pointer"
                style={{
                  background: metric === id ? 'var(--bg-surface)' : 'transparent',
                  color: metric === id ? 'var(--accent-blue)' : 'var(--ink-muted)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {orderedGroups.map(([groupName, items]) => {
          const totalCap = items.reduce((acc, s) => acc + s.marketCapUsdBillions, 0);
          const groupKey = groupBy === 'region' ? `region.${groupName}` : `sector.${groupName}`;
          const translatedGroup = t(groupKey);
          const displayGroupName = translatedGroup === groupKey ? groupName : translatedGroup;
          return (
            <div key={groupName}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
                  {displayGroupName}
                </span>
                <span className="text-xs font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                  {items.length} {t('pulse.stocksUnit')} · ${totalCap.toFixed(0)}B
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {items.map((row) => {
                  const colors = getTileColors(row, metric, isDark);
                  const flexGrow = Math.max(1, Math.round(Math.sqrt(row.marketCapUsdBillions)));
                  const flexBasisPx = Math.max(118, Math.min(220, Math.round(row.marketCapUsdBillions * 0.45)));
                  // Small tiles drop the truncating company name and ETF count;
                  // the full detail stays available in the hover tooltip.
                  const compact = flexBasisPx < 150;
                  const metricText =
                    metric === 'dayChangePct'
                      ? formatPct(row.dayChangePct)
                      : metric === 'fwdPe'
                        ? `${row.fwdPe.toFixed(1)}x`
                        : `F ${row.piotroskiFScore}/9`;

                  return (
                    <button
                      key={row.shareClassFigi}
                      type="button"
                      onClick={() => navigate(`/stocks/${row.shareClassFigi}`)}
                      className="rounded-lg border px-3 py-2.5 text-left cursor-pointer transition-transform hover:-translate-y-0.5 min-w-[116px]"
                      style={{
                        flexGrow,
                        flexBasis: `${flexBasisPx}px`,
                        maxWidth: `${Math.round(flexBasisPx * 1.65)}px`,
                        background: colors.bg,
                        borderColor: colors.border,
                      }}
                      title={`${row.name} (${row.countryCode}) · ${formatPct(row.dayChangePct)} · Fwd P/E ${row.fwdPe}x · F-Score ${row.piotroskiFScore}/9 · ${row.etfOverlapCount} ETFs`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-num text-base font-extrabold tracking-tight" style={{ color: colors.ink }}>
                          {row.primaryListing.localTicker}
                        </span>
                        <span
                          className="text-[11px] font-semibold px-1.5 py-0.5 rounded"
                          style={{
                            background: isDark
                              ? 'rgba(0,0,0,0.35)'
                              : colors.ink === '#FFFFFF'
                                ? 'rgba(0,0,0,0.25)'
                                : 'rgba(255,255,255,0.7)',
                            color: colors.ink,
                          }}
                        >
                          {row.countryCode}
                        </span>
                      </div>
                      {!compact && (
                        <div className="text-xs truncate mt-0.5" style={{ color: colors.sub }}>
                          {row.name}
                        </div>
                      )}
                      <div className={`flex items-center justify-between text-sm font-mono-num font-extrabold tabular-nums${compact ? ' mt-1' : ' mt-1.5'}`} style={{ color: colors.metric ?? colors.ink }}>
                        <span>{metricText}</span>
                        {!compact && <span className="text-[11px] font-medium opacity-80 tabular-nums">{row.etfOverlapCount} ETFs</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

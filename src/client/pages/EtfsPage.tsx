import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Grid3X3 } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { useApiResource } from '@/client/lib/useApiResource';
import { EmptyState, ErrorState, PageSkeleton } from '@/client/components/AsyncState';
import { PortfolioXRayCard } from '@/client/components/etf/PortfolioXRayCard';
import { formatMultiple, formatPct } from '@/shared/currency';
import type { AnchorEtf, EtfPairOverlap, RebalancingDiff, Security } from '@/shared/types';

interface EtfsResponse {
  etfs: Array<AnchorEtf & { indexedHoldingsCount?: number }>;
  sectorBreakdownByEtf: Record<string, Array<{ sector: string; weightPct: number }>>;
  consensusHoldings: Array<Security & { primaryTicker: string; etfWeights: Array<{ etfTicker: string; weightPct: number }> }>;
  rebalancingDiffs: RebalancingDiff[];
}

interface OverlapResponse {
  etfTickers: string[];
  matrix: Record<string, Record<string, EtfPairOverlap>>;
}

export function EtfsPage() {
  const { t } = useI18n();
  const {
    data,
    error: etfsError,
    refetch: refetchEtfs,
  } = useApiResource<EtfsResponse>('/api/etfs');
  const { data: overlap, error: overlapError, refetch: refetchOverlap } =
    useApiResource<OverlapResponse>('/api/etfs/overlap');
  const [overlapMode, setOverlapMode] = useState<'weight' | 'count'>('weight');
  const [selectedPair, setSelectedPair] = useState<{ a: string; b: string }>({ a: 'IWVL', b: 'EFV' });

  if (!data) {
    if (etfsError) return <ErrorState message={etfsError.message} onRetry={refetchEtfs} />;
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold" style={{ color: 'var(--ink-primary)' }}>
          {t('etfs.title')}
        </h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
          {t('etfs.subtitle')}
        </p>
      </div>

      {/* 7 Anchor ETFs Comparison Table */}
      <section
        className="rounded-xl border overflow-hidden"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
              >
                <th className="py-3 px-4 font-semibold">ETF / Issuer</th>
                <th className="py-3 px-3 font-semibold">Strategy Style</th>
                <th className="py-3 px-3 font-semibold">Market Scope</th>
                <th className="py-3 px-3 font-semibold text-right">Indexed / Declared</th>
                <th className="py-3 px-3 font-semibold text-right">TER</th>
                <th className="py-3 px-3 font-semibold text-right">AUM</th>
                <th className="py-3 px-3 font-semibold text-right">P/E</th>
                <th className="py-3 px-3 font-semibold text-right">P/B</th>
                <th className="py-3 px-4 font-semibold text-right">1D %</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {data.etfs.map((etf) => (
                <tr key={etf.ticker} style={{ height: 54 }}>
                  <td className="py-3 px-4">
                    <Link to={`/etfs/${etf.ticker}`} className="group block">
                      <span className="font-mono-num font-bold group-hover:underline" style={{ color: 'var(--accent-blue)' }}>
                        {etf.ticker}
                      </span>
                      <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        {etf.name} · <span style={{ color: 'var(--ink-muted)' }}>{etf.issuer}</span>
                      </div>
                    </Link>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        background: etf.strategyType === 'sector_relative_value' ? 'var(--accent-blue-soft)' : 'var(--positive-soft)',
                        color: etf.strategyType === 'sector_relative_value' ? 'var(--accent-blue)' : 'var(--positive-ink)',
                      }}
                    >
                      {etf.strategyType.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {etf.regionScope}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-xs">
                    <span className="font-bold" style={{ color: 'var(--accent-blue)' }}>{etf.indexedHoldingsCount ?? 0}</span>
                    <span style={{ color: 'var(--ink-muted)' }}> / {etf.holdingsCount}</span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">{etf.terPct.toFixed(2)}%</td>
                  <td className="py-3 px-3 text-right font-mono-num">${etf.aumBillionsUsd.toFixed(1)}B</td>
                  <td className="py-3 px-3 text-right font-mono-num">{formatMultiple(etf.weightedPe)}</td>
                  <td className="py-3 px-3 text-right font-mono-num">{formatMultiple(etf.weightedPb)}</td>
                  <td
                    className="py-3 px-4 text-right font-mono-num font-semibold"
                    style={{ color: etf.dayChangePct >= 0 ? 'var(--positive)' : 'var(--negative)' }}
                  >
                    {formatPct(etf.dayChangePct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Portfolio X-Ray */}
      <PortfolioXRayCard etfs={data.etfs} />

      {/* 7x7 Pairwise ETF Overlap Heatmap Matrix */}
      {!overlap && overlapError && (
        <ErrorState compact message={overlapError.message} onRetry={refetchOverlap} />
      )}
      {overlap && (
        <section
          className="rounded-xl border p-5 space-y-4"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Grid3X3 className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
                <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
                  {t('etfs.overlapTitle')}
                </h2>
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                {t('etfs.overlapSubtitle')}
              </p>
            </div>

            <div
              className="inline-flex rounded-lg border p-0.5 text-xs"
              style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface-subtle)' }}
            >
              {(
                [
                  ['weight', t('etfs.weightOverlap')],
                  ['count', t('etfs.countOverlap')],
                ] as const
              ).map(([modeKey, label]) => (
                <button
                  key={modeKey}
                  type="button"
                  aria-pressed={overlapMode === modeKey}
                  onClick={() => setOverlapMode(modeKey)}
                  className="px-2.5 py-1 rounded-md font-semibold cursor-pointer"
                  style={{
                    background: overlapMode === modeKey ? 'var(--bg-surface)' : 'transparent',
                    color: overlapMode === modeKey ? 'var(--accent-blue)' : 'var(--ink-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-center border-collapse text-xs">
              <thead>
                <tr>
                  <th className="py-2 px-2 text-left font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                    ETF
                  </th>
                  {overlap.etfTickers.map((col) => (
                    <th key={col} className="py-2 px-2 font-mono-num font-bold" style={{ color: 'var(--ink-primary)' }}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {overlap.etfTickers.map((rowTicker) => (
                  <tr key={rowTicker}>
                    <td className="py-1.5 px-2 text-left font-mono-num font-bold" style={{ color: 'var(--ink-primary)' }}>
                      {rowTicker}
                    </td>
                    {overlap.etfTickers.map((colTicker) => {
                      const cell = overlap.matrix[rowTicker]?.[colTicker];
                      const pct = cell
                        ? overlapMode === 'weight'
                          ? cell.weightOverlapPct
                          : cell.countOverlapPct
                        : 0;
                      const isSelf = rowTicker === colTicker;
                      const isSelected = selectedPair.a === rowTicker && selectedPair.b === colTicker;
                      const bg = isSelf
                        ? 'var(--bg-surface-subtle)'
                        : pct >= 50
                          ? 'var(--accent-blue-soft)'
                          : pct >= 20
                            ? 'var(--positive-soft)'
                            : 'transparent';
                      const ink = isSelf
                        ? 'var(--ink-muted)'
                        : pct >= 50
                          ? 'var(--accent-blue)'
                          : pct >= 20
                            ? 'var(--positive-ink)'
                            : 'var(--ink-secondary)';

                      return (
                        <td key={colTicker} className="p-1">
                          <button
                            type="button"
                            onClick={() => setSelectedPair({ a: rowTicker, b: colTicker })}
                            className="w-full py-2 px-1.5 rounded-md border font-mono-num font-semibold cursor-pointer transition-opacity hover:opacity-85"
                            style={{
                              background: bg,
                              borderColor: isSelected ? 'var(--accent-blue)' : 'var(--border-subtle)',
                              color: ink,
                            }}
                          >
                            {pct.toFixed(1)}%
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Drilldown for Selected Pair */}
          {(() => {
            const pair = overlap.matrix[selectedPair.a]?.[selectedPair.b];
            if (!pair) return null;
            return (
              <div
                className="rounded-lg border p-3.5 space-y-2.5"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold" style={{ color: 'var(--ink-primary)' }}>
                    <span className="font-mono-num" style={{ color: 'var(--accent-blue)' }}>
                      {pair.etfA} ∩ {pair.etfB}
                    </span>{' '}
                    — {t('etfs.sharedHoldings')} ({pair.sharedCount})
                  </span>
                  <span className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                    {t('etfs.weightOverlapLabel')} {pair.weightOverlapPct.toFixed(1)}% · {t('etfs.countOverlapLabel')} {pair.countOverlapPct.toFixed(1)}%
                  </span>
                </div>
                {pair.sharedHoldings.length === 0 ? (
                  <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {t('etfs.noSharedPrefix')} {pair.etfA} ∩ {pair.etfB}.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {pair.sharedHoldings.slice(0, 12).map((h) => (
                      <Link
                        key={h.securityId}
                        to={`/stocks/${h.shareClassFigi}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs hover:underline"
                        style={{
                          background: 'var(--bg-surface)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        <span className="font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                          {h.primaryTicker}
                        </span>
                        <span className="truncate max-w-[140px]">{h.name}</span>
                        <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          {h.weightA.toFixed(1)}% / {h.weightB.toFixed(1)}%
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* Sector-Neutral (IWVL/VLUE) vs Deep Value (DFIV/EFV) Sector Exposure */}
      <section
        className="rounded-xl border p-5 space-y-4"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div>
          <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
            {t('etfs.methodologyTitle')}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {t('etfs.methodologyBody')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {['IWVL', 'VLUE', 'DFIV', 'EFV'].map((ticker) => {
            const sectors = data.sectorBreakdownByEtf[ticker] ?? [];
            return (
              <div key={ticker} className="rounded-lg border p-4 space-y-2.5" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-num font-bold text-sm" style={{ color: 'var(--accent-blue)' }}>
                  {ticker} Top Sectors
                </div>
                {sectors.slice(0, 4).map((s) => (
                  <div key={s.sector} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span style={{ color: 'var(--ink-secondary)' }}>{s.sector}</span>
                      <span className="font-mono-num font-semibold">{s.weightPct}%</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, s.weightPct)}%`,
                          background: ticker === 'IWVL' || ticker === 'VLUE' ? 'var(--accent-blue)' : 'var(--positive)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {/* Consensus Global Value Overlap + Rebalancing Diffs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          className="lg:col-span-7 rounded-xl border overflow-hidden"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
              {t('etfs.consensusTitle')}
            </h2>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {data.consensusHoldings.length === 0 && <EmptyState message={t('common.empty')} compact />}
            {data.consensusHoldings.slice(0, 10).map((sec) => (
              <div key={sec.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link to={`/stocks/${sec.shareClassFigi}`} className="font-semibold text-sm hover:underline" style={{ color: 'var(--accent-blue)' }}>
                    <span className="font-mono-num mr-2">{sec.primaryTicker}</span>
                    <span style={{ color: 'var(--ink-primary)' }}>{sec.name}</span>
                  </Link>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {sec.countryCode} · {sec.gicsSector} · F-Score <span className="font-mono-num font-semibold">{sec.piotroskiFScore}/9</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sec.etfWeights.map((w) => (
                    <span
                      key={w.etfTicker}
                      className="font-mono-num text-xs px-2 py-0.5 rounded border"
                      style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                    >
                      {w.etfTicker} {w.weightPct.toFixed(2)}%
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          className="lg:col-span-5 rounded-xl border overflow-hidden"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
              {t('etfs.rebalancingTitle')}
            </h2>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {data.rebalancingDiffs.length === 0 && <EmptyState message={t('common.empty')} compact />}
            {data.rebalancingDiffs.map((d) => {
              const positive = d.weightDeltaPct >= 0;
              return (
                <div key={d.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                      {d.etfTicker} · {d.changeType.replace('_', ' ')}
                    </span>
                    <span className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                      {d.detectedDate}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <Link to={`/stocks/${d.shareClassFigi}`} className="text-sm font-semibold hover:underline">
                      <span className="font-mono-num mr-1.5">{d.primaryTicker}</span>
                      {d.securityName}
                    </Link>
                    <span
                      className="font-mono-num text-sm font-bold"
                      style={{ color: positive ? 'var(--positive)' : 'var(--negative)' }}
                    >
                      {positive ? '+' : ''}
                      {d.weightDeltaPct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {d.eventCycle} ({d.previousWeightPct.toFixed(2)}% → {d.newWeightPct.toFixed(2)}%)
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

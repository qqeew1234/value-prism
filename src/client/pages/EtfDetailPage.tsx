import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal, Layers, Globe2, RefreshCw } from 'lucide-react';
import { formatMultiple, formatPct } from '@/shared/currency';
import { useI18n } from '@/client/lib/i18n';
import { cachedFetchJson, peekCachedJson } from '@/client/lib/apiCache';
import type { AnchorEtf, ExchangeListing, RebalancingDiff, Security, ThesisStatus } from '@/shared/types';

interface EtfHoldingRow extends Security {
  primaryListing: ExchangeListing;
  thesisStatus: ThesisStatus;
  weightPct: number;
  marketValueUsdMillions: number;
  sharesHeld: number;
  asOfDate: string;
}

interface EtfDetailResponse {
  etf: AnchorEtf & { indexedHoldingsCount: number };
  sectorBreakdown: Array<{ sector: string; weightPct: number }>;
  countryBreakdown: Array<{ countryCode: string; region: string; count: number; weightPct: number }>;
  holdings: EtfHoldingRow[];
  rebalancingDiffs: RebalancingDiff[];
  peerEtfs: AnchorEtf[];
}

function thesisPill(status: ThesisStatus, t: (key: string) => string) {
  if (status === 'strengthening') return { bg: 'var(--positive-soft)', ink: 'var(--positive-ink)', label: t('thesis.strengthening') };
  if (status === 'intact') return { bg: 'var(--accent-blue-soft)', ink: 'var(--accent-blue)', label: t('thesis.intact') };
  if (status === 'watch_caution') return { bg: 'var(--warning-soft)', ink: 'var(--warning-ink)', label: t('thesis.watch_caution') };
  return { bg: 'var(--negative-soft)', ink: 'var(--negative-ink)', label: t('thesis.value_trap_risk') };
}

export function EtfDetailPage() {
  const { t } = useI18n();
  const { ticker } = useParams<{ ticker: string }>();
  const url = ticker ? `/api/etfs/${encodeURIComponent(ticker)}` : '';
  const [data, setData] = useState<EtfDetailResponse | null>(() =>
    url ? peekCachedJson<EtfDetailResponse>(url) : null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ticker) return;
    const reqUrl = `/api/etfs/${encodeURIComponent(ticker)}`;
    const cached = peekCachedJson<EtfDetailResponse>(reqUrl);
    setData(cached);
    setError(null);
    let cancelled = false;
    cachedFetchJson<EtfDetailResponse>(reqUrl)
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : `ETF not found: ${ticker}`);
      });
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  if (error) {
    return (
      <div className="rounded-xl border p-8 text-center space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}>
        <div className="text-base font-bold">{error}</div>
        <Link to="/etfs" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline" style={{ color: 'var(--accent-blue)' }}>
          <ArrowLeft className="w-4 h-4" />
          {t('etfDetail.backToList')}
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-32 rounded-xl" style={{ background: 'var(--bg-surface-subtle)' }} />
        <div className="h-80 rounded-xl" style={{ background: 'var(--bg-surface-subtle)' }} />
      </div>
    );
  }

  const { etf, sectorBreakdown, countryBreakdown, holdings, rebalancingDiffs, peerEtfs } = data;
  const pos = etf.dayChangePct >= 0;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & 7-ETF Quick Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/etfs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--accent-blue)' }}
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          {t('etfDetail.allAnchors')}
        </Link>

        <div className="flex flex-wrap gap-1.5">
          {peerEtfs.map((p) => {
            const active = p.ticker === etf.ticker;
            return (
              <Link
                key={p.ticker}
                to={`/etfs/${p.ticker}`}
                className="px-2.5 py-1 rounded-md border text-xs font-mono-num font-bold transition-colors"
                style={{
                  background: active ? 'var(--accent-blue-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-blue-border)' : 'var(--border-default)',
                  color: active ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                }}
              >
                {p.ticker}
              </Link>
            );
          })}
        </div>
      </div>

      {/* ETF Header Summary Card */}
      <section
        className="rounded-xl border p-5 space-y-4"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num text-sm font-bold px-2.5 py-0.5 rounded" style={{ background: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' }}>
                {etf.ticker}
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full" style={{ background: 'var(--positive-soft)', color: 'var(--positive-ink)' }}>
                {etf.strategyType.replace(/_/g, ' ')}
              </span>
              <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                {etf.issuer} · {etf.rebalanceFreq}
              </span>
            </div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--ink-primary)' }}>
              {etf.name}
            </h1>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {t('etfDetail.benchmark')} <strong>{etf.indexName}</strong> · {t('etfDetail.scope')} {etf.regionScope}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="text-right">
              <div className="font-mono-num text-3xl font-bold">${etf.priceUsd.toFixed(2)}</div>
              <div className="font-mono-num text-sm font-bold" style={{ color: pos ? 'var(--positive)' : 'var(--negative)' }}>
                {formatPct(etf.dayChangePct)}
              </div>
            </div>
            <Link
              to={`/screener?etfs=${etf.ticker}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
              style={{ background: 'var(--accent-blue)' }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              {t('etfDetail.openInScreener')}
            </Link>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          {[
            { label: t('etfDetail.expenseRatio'), value: `${etf.terPct.toFixed(2)}%` },
            { label: t('etfDetail.aum'), value: `$${etf.aumBillionsUsd.toFixed(2)}B` },
            { label: t('etfDetail.weightedPe'), value: formatMultiple(etf.weightedPe) },
            { label: t('etfDetail.weightedPb'), value: formatMultiple(etf.weightedPb) },
            { label: t('etfDetail.indexedDeclared'), value: `${etf.indexedHoldingsCount} / ${etf.holdingsCount}` },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-lg p-3 border" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                {kpi.label}
              </div>
              <div className="font-mono-num text-base font-bold mt-0.5" style={{ color: 'var(--ink-primary)' }}>
                {kpi.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Exposure Breakdowns: GICS Sector + Developed Country */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section
          className="rounded-xl border p-5 space-y-3"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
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
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, s.weightPct)}%`, background: 'var(--accent-blue)' }} />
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
            <Globe2 className="w-4 h-4" style={{ color: 'var(--positive)' }} aria-hidden="true" />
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
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, c.weightPct)}%`, background: 'var(--positive)' }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Constituent Holdings Table */}
      <section
        className="rounded-xl border overflow-hidden"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="text-base font-bold">
            {etf.ticker} {t('etfDetail.constituentsWord')} ({holdings.length})
          </h2>
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            {t('etfDetail.openWorkbenchHint')}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
              >
                <th className="py-3 px-4 font-semibold">{t('etfDetail.thSecurity')}</th>
                <th className="py-3 px-3 font-semibold text-right">{t('etfDetail.thWeight')}</th>
                <th className="py-3 px-3 font-semibold text-right">Fwd P/E</th>
                <th className="py-3 px-3 font-semibold text-right">P/B</th>
                <th className="py-3 px-3 font-semibold text-right">{t('etfDetail.thYield')}</th>
                <th className="py-3 px-3 font-semibold text-center">F-Score</th>
                <th className="py-3 px-3 font-semibold text-center">{t('etfDetail.thOverlap')}</th>
                <th className="py-3 px-4 font-semibold">{t('thesis.aiThesis')}</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {holdings.map((h) => {
                const pill = thesisPill(h.thesisStatus, t);
                return (
                  <tr key={h.id} style={{ height: 52 }}>
                    <td className="py-2.5 px-4">
                      <Link to={`/stocks/${h.shareClassFigi}`} className="group block">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num font-bold group-hover:underline" style={{ color: 'var(--accent-blue)' }}>
                            {h.primaryListing.localTicker}
                          </span>
                          <span className="font-mono-num text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-secondary)' }}>
                            {h.countryCode} · {h.primaryListing.mic}
                          </span>
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                          {h.name} <span style={{ color: 'var(--ink-muted)' }}>· {h.gicsSector}</span>
                        </div>
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                      {h.weightPct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{formatMultiple(h.fwdPe)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{formatMultiple(h.pbRatio)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold" style={{ color: 'var(--positive)' }}>
                      {h.shareholderYieldPct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono-num font-bold">{h.piotroskiFScore}/9</td>
                    <td className="py-2.5 px-3 text-center font-mono-num text-xs">{h.etfOverlapCount}/7</td>
                    <td className="py-2.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: pill.bg, color: pill.ink }}>
                        {pill.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rebalancing Diffs for this ETF */}
      {rebalancingDiffs.length > 0 && (
        <section
          className="rounded-xl border p-5 space-y-3"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
            <h2 className="text-base font-bold">{etf.ticker} {t('etfDetail.rebalancingEvents')}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {rebalancingDiffs.map((d) => (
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
      )}
    </div>
  );
}

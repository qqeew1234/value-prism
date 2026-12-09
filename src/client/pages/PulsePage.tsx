import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Filter, Globe2, TrendingUp, TrendingDown, FileText, ArrowRightLeft } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { useApiResource } from '@/client/lib/useApiResource';
import { EmptyState, ErrorState, PageSkeleton } from '@/client/components/AsyncState';
import { ValueTreemap } from '@/client/components/charts/ValueTreemap';
import { AiProvenanceBadge } from '@/client/components/compliance/AiProvenanceBadge';
import { formatMultiple, formatPct } from '@/shared/currency';
import type { ExchangeSessionStatus } from '@/shared/timezone';
import type { CatalystType, DailyBriefing, NewsEventCluster, RegulatoryFiling } from '@/shared/types';
import type { ScreenerRow } from '@/worker/db/repository';

interface PulseResponse {
  exchangeSessions: ExchangeSessionStatus[];
  briefing: DailyBriefing;
  treemapSecurities: ScreenerRow[];
  catalystWire: NewsEventCluster[];
  recentFilings: RegulatoryFiling[];
  fx?: {
    asOfDate: string;
    rates: Record<string, number>;
  };
}

const FX_DISPLAY_CURRENCIES = ['EUR', 'JPY', 'GBP', 'CHF', 'CAD', 'AUD', 'SEK', 'HKD'];

const CATALYST_FILTERS: Array<{ id: 'all' | CatalystType; label: string }> = [
  { id: 'all', label: 'All Signals' },
  { id: 'buyback', label: 'Buybacks' },
  { id: 'dividend', label: 'Dividends' },
  { id: 'insider_cluster', label: 'Insider Cluster' },
  { id: 'activist_stake', label: 'Activist >5%' },
  { id: 'governance_reform', label: 'Governance' },
  { id: 'mna_spinoff', label: 'M&A / Spin-off' },
];

export function PulsePage() {
  const { t } = useI18n();
  const { data, error, refetch } = useApiResource<PulseResponse>('/api/pulse');
  const [catalystFilter, setCatalystFilter] = useState<'all' | CatalystType>('all');

  if (!data) {
    if (error) return <ErrorState message={error.message} onRetry={refetch} />;
    return <PageSkeleton />;
  }

  const filteredWire =
    catalystFilter === 'all'
      ? data.catalystWire
      : data.catalystWire.filter((n) => n.catalystType === catalystFilter);

  const topGainers = [...data.treemapSecurities].sort((a, b) => b.dayChangePct - a.dayChangePct).slice(0, 4);
  const topDecliners = [...data.treemapSecurities].sort((a, b) => a.dayChangePct - b.dayChangePct).slice(0, 4);
  const topYielders = [...data.treemapSecurities]
    .sort((a, b) => b.shareholderYieldPct - a.shareholderYieldPct)
    .slice(0, 4);
  const deepQuality = [...data.treemapSecurities]
    .filter((s) => s.piotroskiFScore >= 7 && s.fwdPe > 0)
    .sort((a, b) => a.fwdPe - b.fwdPe)
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* 6 Developed Exchange Session Clocks */}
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
          {data.exchangeSessions.map((ex) => {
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

      {/* ECB FX Reference Rates Strip */}
      {data.fx && (
        <section
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
            <ArrowRightLeft className="w-3.5 h-3.5" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
            <span>{t('pulse.fxStrip')}</span>
            <span className="font-mono-num font-normal text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              ({data.fx.asOfDate})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num">
            {FX_DISPLAY_CURRENCIES.map((ccy) => {
              const rate = data.fx?.rates[ccy];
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
      )}

      {/* Main Grid: Treemap (left) + Daily Gemini 4 Rotation Brief (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8">
          <ValueTreemap securities={data.treemapSecurities} />
        </div>

        <aside
          className="xl:col-span-4 rounded-xl border p-5 space-y-4"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--accent-ai)' }}>
                {t('pulse.briefing')}
              </div>
              <h2 className="text-base font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                {data.briefing.title}
              </h2>
            </div>
            <AiProvenanceBadge provenance={data.briefing.aiProvenance} />
          </div>

          <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {data.briefing.summary}
          </p>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              {t('pulse.sessionHandoff')}
            </div>
            {data.briefing.sessionHighlights.map((s) => (
              <div
                key={s.region}
                className="rounded-lg p-3 border text-xs leading-relaxed"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              >
                <span className="font-bold mr-1.5" style={{ color: 'var(--ink-primary)' }}>
                  {s.region}:
                </span>
                {s.note}
              </div>
            ))}
          </div>

          <ul className="space-y-2 pt-2 border-t text-xs leading-relaxed" style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}>
            {data.briefing.keyTakeaways.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <TrendingUp className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* Market Movers & Value Leaders */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
          {t('pulse.moversTitle')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              title: t('pulse.topGainers'),
              icon: TrendingUp,
              accent: 'var(--positive)',
              items: topGainers,
              metric: (s: ScreenerRow) => formatPct(s.dayChangePct),
              metricColor: 'var(--positive)',
            },
            {
              title: t('pulse.topDecliners'),
              icon: TrendingDown,
              accent: 'var(--negative)',
              items: topDecliners,
              metric: (s: ScreenerRow) => formatPct(s.dayChangePct),
              metricColor: 'var(--negative)',
            },
            {
              title: t('pulse.topYielders'),
              icon: TrendingUp,
              accent: 'var(--accent-blue)',
              items: topYielders,
              metric: (s: ScreenerRow) => `${s.shareholderYieldPct.toFixed(2)}%`,
              metricColor: 'var(--positive)',
            },
            {
              title: t('pulse.deepValue'),
              icon: TrendingUp,
              accent: 'var(--accent-ai)',
              items: deepQuality,
              metric: (s: ScreenerRow) => `${formatMultiple(s.fwdPe)} · F${s.piotroskiFScore}`,
              metricColor: 'var(--accent-blue)',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-xl border p-4 space-y-2.5"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
                  <Icon className="w-3.5 h-3.5" style={{ color: card.accent }} aria-hidden="true" />
                  <span>{card.title}</span>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {card.items.map((s) => (
                    <Link
                      key={s.shareClassFigi}
                      to={`/stocks/${s.shareClassFigi}`}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs hover:opacity-85"
                    >
                      <div className="min-w-0">
                        <span className="font-mono-num font-bold mr-1.5" style={{ color: 'var(--accent-blue)' }}>
                          {s.primaryListing.localTicker}
                        </span>
                        <span className="truncate" style={{ color: 'var(--ink-primary)' }}>
                          {s.name}
                        </span>
                      </div>
                      <span className="font-mono-num font-bold shrink-0" style={{ color: card.metricColor }}>
                        {card.metric(s)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Row: High-Signal Catalyst Wire + Primary Filings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          className="lg:col-span-8 rounded-xl border p-5"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
              <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
                {t('pulse.catalysts')}
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATALYST_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={catalystFilter === f.id}
                  onClick={() => setCatalystFilter(f.id)}
                  className="px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer border transition-colors"
                  style={{
                    background: catalystFilter === f.id ? 'var(--accent-blue-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: catalystFilter === f.id ? 'var(--accent-blue-border)' : 'var(--border-subtle)',
                    color: catalystFilter === f.id ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {filteredWire.length === 0 && <EmptyState message={t('common.empty')} compact />}
            {filteredWire.map((cluster) => (
              <article key={cluster.id} className="py-4 first:pt-1 last:pb-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/stocks/${cluster.shareClassFigi}`}
                      className="font-mono-num text-xs font-bold px-2 py-0.5 rounded border hover:underline"
                      style={{ background: 'var(--accent-blue-soft)', borderColor: 'var(--accent-blue-border)', color: 'var(--accent-blue)' }}
                    >
                      {cluster.primaryTicker} · {cluster.countryCode}
                    </Link>
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-full uppercase"
                      style={{
                        background: cluster.fundamentalImpact === 'negative' ? 'var(--negative-soft)' : 'var(--positive-soft)',
                        color: cluster.fundamentalImpact === 'negative' ? 'var(--negative-ink)' : 'var(--positive-ink)',
                      }}
                    >
                      {cluster.catalystType.replace('_', ' ')}
                    </span>
                  </div>
                  <AiProvenanceBadge provenance={cluster.aiProvenance} />
                </div>

                <h3 className="text-[15px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                  <Link to={`/stocks/${cluster.shareClassFigi}`} className="hover:underline">
                    {cluster.englishHeadline}
                  </Link>
                </h3>

                <ul className="space-y-1 text-sm leading-relaxed list-disc pl-5" style={{ color: 'var(--ink-secondary)' }}>
                  {cluster.aiSummaryBullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {cluster.sources.map((src) => (
                    <a
                      key={src.id}
                      href={src.canonicalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:underline font-medium"
                      style={{ color: 'var(--accent-blue)' }}
                    >
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      {src.sourceDomain} ({src.language.toUpperCase()})
                    </a>
                  ))}
                  <span className="font-mono-num">{cluster.lastUpdatedAt.slice(0, 16).replace('T', ' ')} UTC</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          className="lg:col-span-4 rounded-xl border p-5"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
              <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
                {t('pulse.primaryFilings')}
              </h2>
            </div>
            <Link to="/wire" className="text-xs font-semibold hover:underline" style={{ color: 'var(--accent-blue)' }}>
              {t('pulse.viewAll')}
            </Link>
          </div>

          <div className="space-y-3">
            {data.recentFilings.length === 0 && <EmptyState message={t('common.empty')} compact />}
            {data.recentFilings.map((f) => (
              <div
                key={f.id}
                className="rounded-lg border p-3.5 space-y-1.5"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                    {f.regime.replace('_', ' ')} · {f.docCode}
                  </span>
                  <Link
                    to={`/stocks/${f.shareClassFigi}`}
                    className="font-mono-num font-bold hover:underline"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {f.primaryTicker}
                  </Link>
                </div>
                <div className="text-sm font-semibold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                  {f.title}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {f.aiSummary}
                </p>
                <a
                  href={f.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                  style={{ color: 'var(--accent-blue)' }}
                >
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  {t('wire.officialSource')}
                </a>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

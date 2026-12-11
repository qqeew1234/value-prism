import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FileCheck2, Newspaper, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { fetchJson } from '@/client/lib/api';
import { invalidateApiCache, peekCachedJson } from '@/client/lib/apiCache';
import { EmptyState, ErrorState } from '@/client/components/AsyncState';
import { AiProvenanceBadge } from '@/client/components/compliance/AiProvenanceBadge';
import type { FilingRegime, NewsEventCluster, RegulatoryFiling, SyncRunRecord } from '@/shared/types';

interface WireResponse {
  news: NewsEventCluster[];
  filings: RegulatoryFiling[];
  /** Full filtered counts (lists are server-capped) — present on fresh responses. */
  newsTotal?: number;
  filingsTotal?: number;
}

interface SyncStatusResponse {
  cronSchedule: string;
  /** True when /api/jobs/* requires SYNC_ADMIN_TOKEN (production): the browser
   *  manual-sync button can then never succeed, so it is hidden instead of
   *  always failing with 401. */
  tokenProtected?: boolean;
  adapters: Record<string, string>;
  marketDataQuota?: {
    dailyUsed: number;
    dailyCap: number;
    minuteUsed: number;
    minuteCap: number;
    restrictedExchanges: string[];
  };
  latestRun: SyncRunRecord | null;
  recentRuns: SyncRunRecord[];
}

export function WirePage() {
  const { t } = useI18n();
  const [data, setData] = useState<WireResponse>(
    () => peekCachedJson<WireResponse>('/api/wire?') ?? { news: [], filings: [] },
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatusResponse | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [regime, setRegime] = useState<'' | FilingRegime>('');
  const [catalystType, setCatalystType] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [wireLoading, setWireLoading] = useState(() => peekCachedJson<WireResponse>('/api/wire?') === null);
  const [wireError, setWireError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const wireRequestRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const loadWire = useCallback(() => {
    const params = new URLSearchParams();
    if (regime) params.set('regime', regime);
    if (catalystType) params.set('catalystType', catalystType);
    if (debouncedQ) params.set('q', debouncedQ);

    const requestId = ++wireRequestRef.current;
    setWireLoading(true);
    fetchJson<WireResponse>(`/api/wire?${params.toString()}`)
      .then((d) => {
        if (wireRequestRef.current !== requestId) return;
        setData(d);
        setWireError(null);
      })
      .catch((err: unknown) => {
        if (wireRequestRef.current !== requestId) return;
        setWireError(err instanceof Error ? err.message : 'Failed to load wire data.');
      })
      .finally(() => {
        if (wireRequestRef.current === requestId) setWireLoading(false);
      });
  }, [regime, catalystType, debouncedQ]);

  const loadSyncStatus = useCallback(() => {
    fetchJson<SyncStatusResponse>('/api/sync/status')
      .then((d) => setSyncStatus(d))
      .catch((err: unknown) => {
        setSyncMessage(err instanceof Error ? err.message : 'Failed to load sync status.');
      });
  }, []);

  useEffect(() => {
    loadWire();
  }, [loadWire]);

  useEffect(() => {
    loadSyncStatus();
  }, [loadSyncStatus]);

  const handleManualSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncMessage(null);
    try {
      await fetchJson('/api/jobs/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxReportsRefresh: 3, updateExistingOnly: true }),
      });
      invalidateApiCache();
      loadSyncStatus();
      loadWire();
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Batch sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--ink-primary)' }}>
            {t('wire.title')}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {t('wire.subtitle')}
          </p>
        </div>

        {/* Only offered when sync endpoints are unprotected (local dev). In
            production they require SYNC_ADMIN_TOKEN, which the browser never
            holds — showing the button would guarantee a 401 on every click. */}
        {syncStatus?.tokenProtected === false && (
          <button
            type="button"
            onClick={handleManualSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            style={{ background: 'var(--accent-blue)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{syncing ? t('wire.runningSync') : t('wire.runSync')}</span>
          </button>
        )}
      </div>

      {syncMessage && (
        <p
          role="alert"
          className="text-xs font-medium rounded-lg border px-3 py-2"
          style={{
            color: 'var(--negative-ink)',
            background: 'var(--negative-soft)',
            borderColor: 'var(--negative)',
          }}
        >
          {syncMessage}
        </p>
      )}

      {wireError && <ErrorState compact message={wireError} onRetry={loadWire} />}

      {/* 6-Stage Batch Pipeline Status Strip */}
      {syncStatus && (
        <section
          className="rounded-xl border p-4 space-y-3"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
                {t('wire.pipelineTitle')}
              </span>
              <span className="font-mono-num px-2 py-0.5 rounded border" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}>
                Cron: {syncStatus.cronSchedule} UTC
              </span>
            </div>
            {syncStatus.latestRun ? (
              <span className="inline-flex items-center gap-1.5 font-mono-num" style={{ color: 'var(--ink-secondary)' }}>
                {syncStatus.latestRun.status === 'completed' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--positive)' }} aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" style={{ color: 'var(--warning)' }} aria-hidden="true" />
                )}
                {t('wire.lastRun')} ({syncStatus.latestRun.triggerSource}): {syncStatus.latestRun.completedAt.slice(0, 19).replace('T', ' ')} UTC
              </span>
            ) : (
              <span style={{ color: 'var(--ink-muted)' }}>{t('wire.noRuns')}</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            {Object.entries(syncStatus.adapters).map(([k, v]) => (
              <span
                key={k}
                className="px-2.5 py-1 rounded-md border font-mono-num"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
              >
                {k}: <strong style={{ color: v.includes('live') || v === 'twelve-data' ? 'var(--positive)' : 'var(--ink-primary)' }}>{v}</strong>
              </span>
            ))}
            {syncStatus.marketDataQuota && (
              <span
                className="px-2.5 py-1 rounded-md border font-mono-num"
                style={{ background: 'var(--accent-blue-soft)', borderColor: 'var(--accent-blue-border)', color: 'var(--accent-blue)' }}
                title={
                  syncStatus.marketDataQuota.restrictedExchanges.length > 0
                    ? `Plan-skipped MICs (24h): ${syncStatus.marketDataQuota.restrictedExchanges.join(', ')}`
                    : 'Twelve Data credit circuit breaker'
                }
              >
                Twelve Data Credits: <strong>{syncStatus.marketDataQuota.dailyUsed}/{syncStatus.marketDataQuota.dailyCap}</strong> day ·{' '}
                <strong>{syncStatus.marketDataQuota.minuteUsed}/{syncStatus.marketDataQuota.minuteCap}</strong> min
                {syncStatus.marketDataQuota.restrictedExchanges.length > 0
                  ? ` · ${syncStatus.marketDataQuota.restrictedExchanges.length} MICs plan-skipped`
                  : ''}
              </span>
            )}
          </div>

          {syncStatus.latestRun && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1">
              {syncStatus.latestRun.stepSummary.map((st) => (
                <div
                  key={st.stage}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between font-mono-num font-bold">
                    <span>{st.stage}</span>
                    <span
                      style={{
                        color:
                          st.status === 'ok'
                            ? 'var(--positive)'
                            : st.status === 'error'
                              ? 'var(--negative)'
                              : 'var(--ink-muted)',
                      }}
                    >
                      {st.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {st.count} {t('wire.items')} · {st.durationMs}ms
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Filters */}
      <section
        className="rounded-xl border p-4 flex flex-wrap items-center gap-3"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={t('wire.filterLabel')}
          placeholder={t('wire.filterPlaceholder')}
          className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
        />

        <select
          value={catalystType}
          onChange={(e) => setCatalystType(e.target.value)}
          aria-label={t('wire.catalystLabel')}
          className="px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
        >
          <option value="">{t('wire.allCatalysts')}</option>
          <option value="buyback">{t('catalyst.buyback')}</option>
          <option value="dividend">{t('catalyst.dividend')}</option>
          <option value="insider_cluster">{t('catalyst.insider_cluster')}</option>
          <option value="activist_stake">{t('catalyst.activist_stake')}</option>
          <option value="governance_reform">{t('catalyst.governance_reform')}</option>
          <option value="mna_spinoff">{t('catalyst.mna_spinoff')}</option>
          <option value="earnings_guidance">{t('catalyst.earnings_guidance')}</option>
        </select>

        <select
          value={regime}
          onChange={(e) => setRegime(e.target.value as '' | FilingRegime)}
          aria-label={t('wire.regimeLabel')}
          className="px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
        >
          <option value="">{t('wire.allRegimes')}</option>
          <option value="SEC_EDGAR">US SEC EDGAR</option>
          <option value="JP_EDINET">Japan FSA EDINET v2</option>
          <option value="UK_RNS">UK LSE RNS / FCA</option>
          <option value="EU_ESAP">EU ESAP Bridge</option>
        </select>
      </section>

      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-6 transition-opacity ${wireLoading ? 'opacity-60' : ''}`}
        aria-busy={wireLoading}
      >
        {/* Deduplicated News Event Clusters */}
        <section
          className="lg:col-span-7 rounded-xl border p-5 space-y-4"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
            <h2 className="text-base font-bold">
              {t('wire.newsClusters')} ({data.newsTotal ?? data.news.length})
              {(data.newsTotal ?? data.news.length) > data.news.length && (
                <span className="font-mono-num text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                  {' '}· showing {data.news.length}
                </span>
              )}
            </h2>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {data.news.length === 0 && <EmptyState message={t('common.empty')} compact />}
            {data.news.map((c) => (
              <article key={c.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/stocks/${c.shareClassFigi}`}
                      className="font-mono-num text-xs font-bold px-2 py-0.5 rounded"
                      style={{ background: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' }}
                    >
                      {c.primaryTicker} · {c.countryCode}
                    </Link>
                    <span className="text-xs font-semibold uppercase" style={{ color: 'var(--ink-muted)' }}>
                      {c.catalystType.replace('_', ' ')}
                    </span>
                  </div>
                  <AiProvenanceBadge provenance={c.aiProvenance} />
                </div>

                <h3 className="text-[15px] font-bold leading-snug">{c.englishHeadline}</h3>
                <ul className="list-disc pl-5 text-sm space-y-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {c.aiSummaryBullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                  {c.sources.map((s) => (
                    <a
                      key={s.id}
                      href={s.canonicalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium hover:underline"
                      style={{ color: 'var(--accent-blue)' }}
                    >
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      {s.sourceDomain} ({s.language.toUpperCase()})
                    </a>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Official Regulatory Filings */}
        <section
          className="lg:col-span-5 rounded-xl border p-5 space-y-4"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4" style={{ color: 'var(--positive)' }} aria-hidden="true" />
            <h2 className="text-base font-bold">
              {t('wire.officialFilings')} ({data.filingsTotal ?? data.filings.length})
              {(data.filingsTotal ?? data.filings.length) > data.filings.length && (
                <span className="font-mono-num text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                  {' '}· showing {data.filings.length}
                </span>
              )}
            </h2>
          </div>

          <div className="space-y-3">
            {data.filings.length === 0 && <EmptyState message={t('common.empty')} compact />}
            {data.filings.map((f) => (
              <div key={f.id} className="rounded-lg border p-4 space-y-2" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                    {f.regime} · {f.docCode}
                  </span>
                  <Link to={`/stocks/${f.shareClassFigi}`} className="font-mono-num font-bold hover:underline">
                    {f.primaryTicker} ({f.countryCode})
                  </Link>
                </div>
                <div className="text-sm font-bold leading-snug">{f.title}</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {f.aiSummary}
                </p>
                <div className="flex items-center justify-between pt-1">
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
                  <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {f.filedAt.slice(0, 10)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

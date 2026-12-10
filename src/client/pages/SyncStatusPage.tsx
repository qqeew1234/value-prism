import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  PauseCircle,
  PowerOff,
  RefreshCw,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { useI18n, type Locale } from '@/client/lib/i18n';
import { fetchJson } from '@/client/lib/api';
import { EmptyState, ErrorState, PageSkeleton } from '@/client/components/AsyncState';
import type {
  SyncHealthReport,
  SyncOverallStatus,
  SyncSourceHealth,
  SyncSourceStatus,
  SyncStageResult,
} from '@/shared/types';

const AUTO_REFRESH_MS = 60_000;
const TICK_MS = 30_000;

interface StatusMeta {
  icon: LucideIcon;
  color: string;
  background: string;
}

function sourceStatusMeta(status: SyncSourceStatus): StatusMeta {
  switch (status) {
    case 'operational':
      return { icon: CheckCircle2, color: 'var(--positive-ink)', background: 'var(--positive-soft)' };
    case 'fallback':
    case 'stale':
      return { icon: status === 'stale' ? Clock : AlertTriangle, color: 'var(--warning-ink)', background: 'var(--warning-soft)' };
    case 'error':
      return { icon: XCircle, color: 'var(--negative-ink)', background: 'var(--negative-soft)' };
    case 'skipped':
      return { icon: PauseCircle, color: 'var(--ink-muted)', background: 'var(--bg-surface-subtle)' };
    case 'not_configured':
      return { icon: PowerOff, color: 'var(--ink-muted)', background: 'var(--bg-surface-subtle)' };
    default:
      return { icon: HelpCircle, color: 'var(--ink-muted)', background: 'var(--bg-surface-subtle)' };
  }
}

function overallStatusMeta(status: SyncOverallStatus): StatusMeta {
  switch (status) {
    case 'operational':
      return { icon: CheckCircle2, color: 'var(--positive-ink)', background: 'var(--positive-soft)' };
    case 'outage':
      return { icon: XCircle, color: 'var(--negative-ink)', background: 'var(--negative-soft)' };
    case 'degraded':
      return { icon: AlertTriangle, color: 'var(--warning-ink)', background: 'var(--warning-soft)' };
    default:
      return { icon: HelpCircle, color: 'var(--ink-muted)', background: 'var(--bg-surface-subtle)' };
  }
}

function formatAbsolute(iso: string | null, locale: Locale): string | null {
  if (!iso) return null;
  // Date-only evidence (e.g. ECB as-of date) is shown verbatim to avoid timezone shifting.
  if (iso.length === 10) return iso;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'ko' ? 'ko-KR' : 'en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function formatRelative(
  iso: string | null,
  nowMs: number,
  locale: Locale,
  t: (key: string) => string,
): string {
  if (!iso) return t('sync.never');
  const ms = Date.parse(iso.length === 10 ? `${iso}T00:00:00.000Z` : iso);
  if (!Number.isFinite(ms)) return t('sync.never');
  const diffSec = Math.floor((nowMs - ms) / 1000);
  if (diffSec < 60) return t('sync.justNow');
  const join = (n: number, key: string) => (locale === 'ko' ? `${n}${t(key)}` : `${n} ${t(key)}`);
  if (diffSec < 3600) return join(Math.floor(diffSec / 60), 'sync.agoMin');
  if (diffSec < 172_800) return join(Math.floor(diffSec / 3600), 'sync.agoHours');
  return join(Math.floor(diffSec / 86_400), 'sync.agoDays');
}

function QuotaBar({ used, cap }: { used: number; cap: number }) {
  const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
  return (
    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-subtle)' }} aria-hidden="true">
      <div
        className="h-full rounded-full"
        style={{ width: `${pct}%`, background: pct >= 80 ? 'var(--warning)' : 'var(--positive)' }}
      />
    </div>
  );
}

function StageChip({ stage }: { stage: SyncStageResult }) {
  const color =
    stage.status === 'ok'
      ? 'var(--positive-ink)'
      : stage.status === 'error'
        ? 'var(--negative-ink)'
        : 'var(--warning-ink)';
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono-num text-[11px]"
      style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color }}
      title={stage.detail}
    >
      {stage.stage} · {stage.status} · {stage.count}
    </span>
  );
}

export function SyncStatusPage() {
  const { locale, t } = useI18n();
  const [data, setData] = useState<SyncHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const inFlightRef = useRef(false);

  const load = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setRefreshing(true);
    try {
      const report = await fetchJson<SyncHealthReport>('/api/sync/health');
      setData(report);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sync health.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const refreshTimer = setInterval(() => void load(), AUTO_REFRESH_MS);
    const tickTimer = setInterval(() => setNowTick(Date.now()), TICK_MS);
    return () => {
      clearInterval(refreshTimer);
      clearInterval(tickTimer);
    };
  }, [load]);

  if (!data) {
    if (error) return <ErrorState message={error} onRetry={() => void load()} />;
    if (loading) return <PageSkeleton blocks={3} />;
    return <PageSkeleton blocks={3} />;
  }

  const overall = overallStatusMeta(data.overallStatus);
  const OverallIcon = overall.icon;
  const attention = data.summary.fallback + data.summary.stale + data.summary.skipped;
  const groups = Array.from(new Set(data.sources.map((s) => s.group)));
  const checkedAbs = formatAbsolute(data.checkedAt, locale);
  const checkedUtc = `${data.checkedAt.slice(0, 19).replace('T', ' ')} UTC`;

  const summaryCards = [
    { label: t('sync.summaryTotal'), value: data.summary.total, color: 'var(--ink-primary)' },
    { label: t('sync.summaryOk'), value: data.summary.operational, color: 'var(--positive)' },
    { label: t('sync.summaryAttention'), value: attention, color: 'var(--warning-ink)' },
    { label: t('sync.summaryError'), value: data.summary.error, color: 'var(--negative)' },
    { label: t('sync.summaryNotConfigured'), value: data.summary.notConfigured, color: 'var(--ink-muted)' },
  ];

  const renderSource = (source: SyncSourceHealth) => {
    const meta = sourceStatusMeta(source.status);
    const Icon = meta.icon;
    const lastSyncAbs = formatAbsolute(source.lastSyncAt, locale);
    const lastAttemptAbs = formatAbsolute(source.lastAttemptAt, locale);
    const evidenceAbs = formatAbsolute(source.evidenceAt, locale);
    return (
      <article
        key={source.id}
        className="rounded-xl border p-4 space-y-3"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                {source.name}
              </h3>
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border"
                style={{
                  color: source.configured ? 'var(--positive-ink)' : 'var(--ink-muted)',
                  background: source.configured ? 'var(--positive-soft)' : 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {source.configured ? t('sync.configured') : t('sync.keyMissing')}
              </span>
              {source.stage && (
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  stage: {source.stage}
                </span>
              )}
            </div>
            <p className="text-xs font-mono-num mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              {source.provider}
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold shrink-0"
            style={{ color: meta.color, background: meta.background }}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            {t(`sync.status.${source.status}`)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <div className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              {t('sync.lastSync')}
            </div>
            {lastSyncAbs ? (
              <>
                <div className="font-mono-num font-semibold mt-0.5" style={{ color: 'var(--ink-primary)' }}>
                  {lastSyncAbs}
                </div>
                <div style={{ color: 'var(--ink-muted)' }}>
                  {formatRelative(source.lastSyncAt, nowTick, locale, t)}
                  {source.lastCount !== null ? ` · ${source.lastCount} ${t('wire.items')}` : ''}
                  {source.lastDurationMs !== null ? ` · ${source.lastDurationMs}ms` : ''}
                </div>
              </>
            ) : (
              <div className="mt-0.5 font-medium" style={{ color: 'var(--ink-muted)' }}>
                {t('sync.never')}
              </div>
            )}
            {lastAttemptAbs && lastAttemptAbs !== lastSyncAbs && (
              <div className="font-mono-num text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                {t('sync.lastAttempt')}: {lastAttemptAbs} ({formatRelative(source.lastAttemptAt, nowTick, locale, t)})
              </div>
            )}
          </div>
          <div>
            <div className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              {t('sync.evidence')}
            </div>
            {evidenceAbs ? (
              <>
                <div className="font-mono-num font-semibold mt-0.5" style={{ color: 'var(--ink-primary)' }}>
                  {evidenceAbs}
                </div>
                {source.evidenceCount !== null && (
                  <div className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                    {source.evidenceCount} {t('wire.items')}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-0.5 font-medium" style={{ color: 'var(--ink-muted)' }}>
                {t('sync.never')}
              </div>
            )}
          </div>
          <div>
            <div className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              {t('sync.status')}
            </div>
            <div className="mt-0.5 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {source.detail}
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6" aria-busy={loading || refreshing}>
      {/* Header + overall status */}
      <section
        className="rounded-xl border p-5"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold"
              style={{ color: overall.color, background: overall.background }}
            >
              <OverallIcon className="w-4 h-4" aria-hidden="true" />
              {t(`sync.overall.${data.overallStatus}`)}
            </span>
            <h1 className="text-xl font-bold" style={{ color: 'var(--ink-primary)' }}>
              {t('sync.title')}
            </h1>
            <p className="text-sm max-w-2xl" style={{ color: 'var(--ink-muted)' }}>
              {t('sync.subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ background: 'var(--accent-blue)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{refreshing ? t('sync.refreshing') : t('sync.refresh')}</span>
            </button>
            <Link
              to="/wire"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer"
              style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            >
              {t('sync.manualSync')}
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-4 text-xs" style={{ color: 'var(--ink-secondary)' }}>
          <span>
            <span className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              {t('sync.checkedAt')}:{' '}
            </span>
            <span className="font-mono-num font-semibold">{checkedAbs}</span>{' '}
            <span className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
              ({checkedUtc} · {formatRelative(data.checkedAt, nowTick, locale, t)})
            </span>
          </span>
          <span className="font-mono-num">
            {t('sync.cron')}: {data.cronSchedule}
          </span>
          <span
            className="font-semibold"
            style={{ color: data.tokenProtected ? 'var(--positive-ink)' : 'var(--warning-ink)' }}
          >
            {data.tokenProtected ? t('sync.tokenProtected') : t('sync.tokenOpen')}
          </span>
          <span className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
            D1: {data.storage.database} · KV: {data.storage.cache} · env: {data.environment}
          </span>
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="text-xs font-medium rounded-lg border px-3 py-2"
          style={{ color: 'var(--negative-ink)', background: 'var(--negative-soft)', borderColor: 'var(--negative)' }}
        >
          {error}
        </p>
      )}

      {!data.latestRun && (
        <p
          className="text-xs font-medium rounded-lg border px-3 py-2"
          style={{ color: 'var(--warning-ink)', background: 'var(--warning-soft)', borderColor: 'var(--warning)' }}
        >
          {t('sync.noRuns')}
        </p>
      )}

      {/* Summary cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border px-4 py-3"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              {card.label}
            </div>
            <div className="text-xl font-bold font-mono-num mt-0.5" style={{ color: card.color }}>
              {card.value}
            </div>
          </div>
        ))}
      </section>

      {/* Per-source status, grouped */}
      {groups.map((group) => (
        <section key={group} className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
            {group}
          </h2>
          <div className="grid grid-cols-1 gap-3">
            {data.sources.filter((s) => s.group === group).map(renderSource)}
          </div>
        </section>
      ))}

      {/* Provider quotas */}
      {(data.marketDataQuota || data.groundingQuota) && (
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
            {t('sync.quotaTitle')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.marketDataQuota && (
              <div
                className="rounded-xl border p-4 space-y-3"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
              >
                <div className="text-sm font-bold">{t('sync.marketQuota')}</div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono-num">
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {data.marketDataQuota.dailyUsed}/{data.marketDataQuota.dailyCap} / {t('sync.perDay')}
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {data.marketDataQuota.minuteUsed}/{data.marketDataQuota.minuteCap} / {t('sync.perMinute')}
                    </span>
                  </div>
                  <QuotaBar used={data.marketDataQuota.dailyUsed} cap={data.marketDataQuota.dailyCap} />
                </div>
                {data.marketDataQuota.restrictedExchanges.length > 0 && (
                  <p className="text-[11px] font-mono-num" style={{ color: 'var(--warning-ink)' }}>
                    {data.marketDataQuota.restrictedExchanges.join(', ')} · {t('sync.restrictedMics')}
                  </p>
                )}
              </div>
            )}
            {data.groundingQuota && (
              <div
                className="rounded-xl border p-4 space-y-3"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold">{t('sync.groundingQuota')}</div>
                  {!data.groundingQuota.allowed && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{ color: 'var(--warning-ink)', background: 'var(--warning-soft)' }}
                    >
                      {t('sync.status.stale')}
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono-num">
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {data.groundingQuota.monthlyUsed}/{data.groundingQuota.monthlyCap} / {t('sync.perMonth')}
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {data.groundingQuota.dailyUsed}/{data.groundingQuota.dailyCap} / {t('sync.perDay')}
                    </span>
                  </div>
                  <QuotaBar used={data.groundingQuota.monthlyUsed} cap={data.groundingQuota.monthlyCap} />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Recent run history */}
      <section
        className="rounded-xl border p-5 space-y-4"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <h2 className="text-base font-bold">{t('sync.historyTitle')}</h2>
        {data.recentRuns.length === 0 ? (
          <EmptyState message={t('sync.noRuns')} compact />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[680px]">
              <thead>
                <tr style={{ color: 'var(--ink-muted)' }}>
                  <th className="text-left font-bold uppercase tracking-wider py-2 pr-3">{t('sync.lastSync')}</th>
                  <th className="text-left font-bold uppercase tracking-wider py-2 pr-3">Trigger</th>
                  <th className="text-left font-bold uppercase tracking-wider py-2 pr-3">{t('sync.status')}</th>
                  <th className="text-left font-bold uppercase tracking-wider py-2">Stages</th>
                </tr>
              </thead>
              <tbody>
                {data.recentRuns.map((run) => (
                  <tr key={run.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className="font-mono-num font-semibold">{formatAbsolute(run.completedAt, locale)}</span>{' '}
                      <span style={{ color: 'var(--ink-muted)' }}>
                        ({formatRelative(run.completedAt, nowTick, locale, t)})
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono-num">{run.triggerSource}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className="inline-flex px-2 py-0.5 rounded-full font-bold"
                        style={{
                          color: run.status === 'completed' ? 'var(--positive-ink)' : 'var(--warning-ink)',
                          background: run.status === 'completed' ? 'var(--positive-soft)' : 'var(--warning-soft)',
                        }}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {run.stepSummary.map((st) => (
                          <StageChip key={`${run.id}-${st.stage}`} stage={st} />
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
        {t('sync.note')}
      </p>
    </div>
  );
}

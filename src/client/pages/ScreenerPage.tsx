import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, RotateCcw, ArrowUpDown, Star } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { useAuth } from '@/client/lib/auth';
import { formatCurrencyValue, formatMultiple, formatPct } from '@/shared/currency';
import type { ThesisStatus, ValueStyleTag } from '@/shared/types';
import type { ScreenerRow } from '@/worker/db/repository';

import { ALLOWED_COUNTRY_CODES } from '@/shared/allowlist';

const COUNTRIES = [...ALLOWED_COUNTRY_CODES];
const PAGE_SIZE = 25;
const ANCHOR_ETFS = ['IWVL', 'XDEV', 'EFV', 'VLUE', 'VTV', 'DFIV', 'AVDV'];
const VALUE_STYLES: Array<{ id: ValueStyleTag; labelKey: string }> = [
  { id: 'sector_relative_value', labelKey: 'style.sectorRelative' },
  { id: 'deep_absolute_value', labelKey: 'style.deepValue' },
  { id: 'small_cap_value', labelKey: 'style.smallCap' },
  { id: 'cap_weighted_value', labelKey: 'style.capWeighted' },
  { id: 'consensus_global_value', labelKey: 'style.consensus' },
];

function thesisBadgeStyle(status: ThesisStatus, t: (key: string) => string) {
  if (status === 'strengthening') return { bg: 'var(--positive-soft)', ink: 'var(--positive-ink)', label: t('thesis.strengthening') };
  if (status === 'intact') return { bg: 'var(--accent-blue-soft)', ink: 'var(--accent-blue)', label: t('thesis.intact') };
  if (status === 'watch_caution') return { bg: 'var(--warning-soft)', ink: 'var(--warning-ink)', label: t('thesis.watch_caution') };
  return { bg: 'var(--negative-soft)', ink: 'var(--negative-ink)', label: t('thesis.value_trap_risk') };
}

export function ScreenerPage() {
  const { t } = useI18n();
  const { watchlistFigis, toggleWatchlist } = useAuth();
  const [searchParams] = useSearchParams();
  const [watchlistOnly, setWatchlistOnly] = useState(false);

  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [selectedEtfs, setSelectedEtfs] = useState<string[]>(() => {
    const initial = searchParams.get('etfs');
    return initial ? initial.split(',').filter(Boolean) : [];
  });

  const urlEtfsParam = searchParams.get('etfs');
  useEffect(() => {
    if (urlEtfsParam !== null) {
      setSelectedEtfs(urlEtfsParam.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean));
    }
  }, [urlEtfsParam]);
  const [selectedStyles, setSelectedStyles] = useState<ValueStyleTag[]>([]);
  const [minFScore, setMinFScore] = useState<number>(0);
  const [maxFwdPe, setMaxFwdPe] = useState<string>('');
  const [thesisStatus, setThesisStatus] = useState<string>('');
  const [currency, setCurrency] = useState<'NATIVE' | 'USD'>('NATIVE');
  const [sortBy, setSortBy] = useState<string>('marketCapUsdBillions');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [rows, setRows] = useState<ScreenerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPage(0);
  }, [selectedCountries, selectedEtfs, selectedStyles, minFScore, maxFwdPe, thesisStatus, currency, sortBy, sortDir, q, watchlistOnly]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedCountries.length) params.set('countries', selectedCountries.join(','));
    if (selectedEtfs.length) params.set('etfs', selectedEtfs.join(','));
    if (selectedStyles.length) params.set('styles', selectedStyles.join(','));
    if (minFScore > 0) params.set('minFScore', String(minFScore));
    if (maxFwdPe) params.set('maxFwdPe', maxFwdPe);
    if (thesisStatus) params.set('thesisStatus', thesisStatus);
    if (watchlistOnly) params.set('watchlistOnly', 'true');
    params.set('currency', currency);
    params.set('sortBy', sortBy);
    params.set('sortDir', sortDir);
    params.set('limit', String(PAGE_SIZE));
    params.set('offset', String(page * PAGE_SIZE));
    if (q.trim()) params.set('q', q.trim());

    setLoading(true);
    fetch(`/api/screener?${params.toString()}`)
      .then((r) => r.json() as Promise<{ rows?: ScreenerRow[]; totalCount?: number }>)
      .then((data) => {
        setRows(data.rows ?? []);
        setTotalCount(data.totalCount ?? (data.rows?.length ?? 0));
      })
      .finally(() => setLoading(false));
  }, [selectedCountries, selectedEtfs, selectedStyles, minFScore, maxFwdPe, thesisStatus, currency, sortBy, sortDir, q, page, watchlistOnly]);

  const toggleItem = <T extends string>(list: T[], item: T, setter: (next: T[]) => void) => {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const exportCsv = () => {
    const header = [
      'Ticker', 'Name', 'FIGI', 'Country', 'MIC', 'Sector', 'Price', 'Currency',
      'Fwd_PE', 'PB', 'EV_CFO', 'FCF_Yield_Pct', 'Shareholder_Yield_Pct', 'Piotroski_FScore', 'ETF_Overlap', 'Thesis_Status',
    ];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.primaryListing.localTicker,
          `"${r.name.replace(/"/g, '""')}"`,
          r.shareClassFigi,
          r.countryCode,
          r.primaryListing.mic,
          `"${r.gicsSector}"`,
          r.displayPrice,
          r.displayCurrency,
          r.fwdPe,
          r.pbRatio,
          r.evToCfo,
          r.fcfYieldPct,
          r.shareholderYieldPct,
          r.piotroskiFScore,
          r.etfOverlapCount,
          r.thesisStatus,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `value-prism-screener-${currency.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetAll = () => {
    setSelectedCountries([]);
    setSelectedEtfs([]);
    setSelectedStyles([]);
    setMinFScore(0);
    setMaxFwdPe('');
    setThesisStatus('');
    setQ('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--ink-primary)' }}>
            {t('screener.title')}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {t('screener.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Native vs USD Toggle */}
          <div className="inline-flex rounded-lg border p-0.5 text-xs" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface-subtle)' }}>
            {(['NATIVE', 'USD'] as const).map((ccy) => (
              <button
                key={ccy}
                type="button"
                onClick={() => setCurrency(ccy)}
                className="px-3 py-1.5 rounded-md font-semibold cursor-pointer"
                style={{
                  background: currency === ccy ? 'var(--bg-surface)' : 'transparent',
                  color: currency === ccy ? 'var(--accent-blue)' : 'var(--ink-muted)',
                }}
              >
                {ccy === 'NATIVE' ? t('screener.nativeCurrency') : 'USD (ECB FX)'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setWatchlistOnly((w) => !w)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              background: watchlistOnly ? 'var(--warning-soft)' : 'var(--bg-surface)',
              borderColor: watchlistOnly ? 'var(--warning)' : 'var(--border-default)',
              color: watchlistOnly ? 'var(--warning-ink)' : 'var(--ink-secondary)',
            }}
          >
            <Star className="w-3.5 h-3.5" fill={watchlistOnly ? 'currentColor' : 'none'} aria-hidden="true" />
            {t('screener.watchlist')} ({watchlistFigis.size})
          </button>

          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-secondary)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t('screener.reset')}
          </button>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'var(--accent-blue)' }}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t('screener.export')}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <section
        className="rounded-xl border p-4 space-y-4"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.searchLabel')}
            </label>
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('screener.searchPlaceholder')}
              className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
              style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.fScoreGuard')}
            </label>
            <div className="flex gap-1.5">
              {[0, 6, 7, 8].map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setMinFScore(score)}
                  className="flex-1 py-2 rounded-lg border text-xs font-mono-num font-semibold cursor-pointer"
                  style={{
                    background: minFScore === score ? 'var(--accent-blue-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: minFScore === score ? 'var(--accent-blue-border)' : 'var(--border-subtle)',
                    color: minFScore === score ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                  }}
                >
                  {score === 0 ? t('common.all') : `≥ ${score}`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.maxFwdPe')}
            </label>
            <input
              type="number"
              step="0.5"
              value={maxFwdPe}
              onChange={(e) => setMaxFwdPe(e.target.value)}
              placeholder={t('screener.pePlaceholder')}
              className="w-full px-3 py-2 rounded-lg border text-sm font-mono-num outline-none"
              style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.thesisLabel')}
            </label>
            <select
              value={thesisStatus}
              onChange={(e) => setThesisStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
              style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            >
              <option value="">{t('screener.allThesisStates')}</option>
              <option value="strengthening">{t('thesis.strengthening')}</option>
              <option value="intact">{t('thesis.intact')}</option>
              <option value="watch_caution">{t('thesis.watch_caution')}</option>
              <option value="value_trap_risk">{t('thesis.value_trap_risk')}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.developedMarkets')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COUNTRIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleItem(selectedCountries, c, setSelectedCountries)}
                  className="px-2.5 py-1 rounded-md border text-xs font-mono-num font-semibold cursor-pointer"
                  style={{
                    background: selectedCountries.includes(c) ? 'var(--accent-blue-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: selectedCountries.includes(c) ? 'var(--accent-blue-border)' : 'var(--border-subtle)',
                    color: selectedCountries.includes(c) ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.anchorEtfMembership')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ANCHOR_ETFS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => toggleItem(selectedEtfs, e, setSelectedEtfs)}
                  className="px-2.5 py-1 rounded-md border text-xs font-mono-num font-semibold cursor-pointer"
                  style={{
                    background: selectedEtfs.includes(e) ? 'var(--accent-blue-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: selectedEtfs.includes(e) ? 'var(--accent-blue-border)' : 'var(--border-subtle)',
                    color: selectedEtfs.includes(e) ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                  }}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.valueStyle')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {VALUE_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleItem(selectedStyles, st.id, setSelectedStyles)}
                  className="px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer"
                  style={{
                    background: selectedStyles.includes(st.id) ? 'var(--accent-ai-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: selectedStyles.includes(st.id) ? 'var(--accent-ai-border)' : 'var(--border-subtle)',
                    color: selectedStyles.includes(st.id) ? 'var(--accent-ai)' : 'var(--ink-secondary)',
                  }}
                >
                  {t(st.labelKey)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* High-Readability Data Table */}
      <section
        className="rounded-xl border overflow-hidden"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}>
          <span>
            {t('screener.showing')} <strong className="font-mono-num" style={{ color: 'var(--ink-primary)' }}>{rows.length}</strong> {t('screener.ofCount')}{' '}
            <strong className="font-mono-num" style={{ color: 'var(--ink-primary)' }}>{totalCount}</strong> {t('screener.developedEquitiesNote')}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-2.5 py-1 rounded border font-semibold cursor-pointer disabled:opacity-40"
              style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            >
              {t('screener.prev')}
            </button>
            <span className="font-mono-num">
              {t('screener.page')} {page + 1} / {Math.max(1, Math.ceil(totalCount / PAGE_SIZE))}
            </span>
            <button
              type="button"
              disabled={(page + 1) * PAGE_SIZE >= totalCount}
              onClick={() => setPage((p) => p + 1)}
              className="px-2.5 py-1 rounded border font-semibold cursor-pointer disabled:opacity-40"
              style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            >
              {t('screener.next')}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
              >
                <th className="py-3 px-4 font-semibold">{t('screener.securityVenue')}</th>
                <th className="py-3 px-3 font-semibold text-right">{t('screener.price')} ({currency})</th>
                <th className="py-3 px-3 font-semibold text-right">
                  <button type="button" onClick={() => handleSort('dayChangePct')} className="inline-flex items-center gap-1 cursor-pointer">
                    1D % <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold text-right">
                  <button type="button" onClick={() => handleSort('fwdPe')} className="inline-flex items-center gap-1 cursor-pointer">
                    Fwd P/E <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold text-right">
                  <button type="button" onClick={() => handleSort('pbRatio')} className="inline-flex items-center gap-1 cursor-pointer">
                    P/B <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold text-right">
                  <button type="button" onClick={() => handleSort('fcfYieldPct')} className="inline-flex items-center gap-1 cursor-pointer">
                    FCF Yld <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold text-right">
                  <button type="button" onClick={() => handleSort('shareholderYieldPct')} className="inline-flex items-center gap-1 cursor-pointer">
                    Sh. Yield <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold text-center">
                  <button type="button" onClick={() => handleSort('piotroskiFScore')} className="inline-flex items-center gap-1 cursor-pointer">
                    F-Score <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold">{t('screener.etfOverlap')}</th>
                <th className="py-3 px-4 font-semibold">{t('thesis.aiThesis')}</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {rows.map((row) => {
                const badge = thesisBadgeStyle(row.thesisStatus, t);
                const pos = row.dayChangePct >= 0;
                return (
                  <tr
                    key={row.shareClassFigi}
                    className="transition-colors hover:opacity-95"
                    style={{ height: 56 }}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => void toggleWatchlist(row.shareClassFigi)}
                          className="mt-0.5 p-1 rounded cursor-pointer"
                          style={{ color: watchlistFigis.has(row.shareClassFigi) ? 'var(--warning)' : 'var(--ink-muted)' }}
                          aria-label={`${t('screener.watchlist')}: ${row.name}`}
                        >
                          <Star className="w-4 h-4" fill={watchlistFigis.has(row.shareClassFigi) ? 'currentColor' : 'none'} />
                        </button>
                        <Link to={`/stocks/${row.shareClassFigi}`} className="group block">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-bold text-sm group-hover:underline" style={{ color: 'var(--accent-blue)' }}>
                              {row.primaryListing.localTicker}
                            </span>
                            <span className="text-xs px-1.5 py-0.5 rounded font-mono-num font-semibold" style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-secondary)' }}>
                              {row.countryCode} · {row.primaryListing.mic}
                            </span>
                          </div>
                          <div className="text-xs font-medium mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                            {row.name} <span style={{ color: 'var(--ink-muted)' }}>· {row.gicsSector}</span>
                          </div>
                        </Link>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold">
                      <div>{formatCurrencyValue(row.displayPrice, row.displayCurrency)}</div>
                      {row.normalizedGbpPrice && currency === 'NATIVE' && (
                        <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          = £{row.normalizedGbpPrice.toFixed(2)}
                        </div>
                      )}
                    </td>
                    <td
                      className="py-3 px-3 text-right font-mono-num font-semibold"
                      style={{ color: pos ? 'var(--positive)' : 'var(--negative)' }}
                    >
                      {formatPct(row.dayChangePct)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num">{formatMultiple(row.fwdPe)}</td>
                    <td className="py-3 px-3 text-right font-mono-num">{formatMultiple(row.pbRatio)}</td>
                    <td className="py-3 px-3 text-right font-mono-num">{row.fcfYieldPct.toFixed(1)}%</td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold" style={{ color: 'var(--positive)' }}>
                      {row.shareholderYieldPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className="inline-block font-mono-num font-bold text-xs px-2 py-1 rounded-md"
                        style={{
                          background: row.piotroskiFScore >= 7 ? 'var(--positive-soft)' : row.piotroskiFScore >= 5 ? 'var(--warning-soft)' : 'var(--negative-soft)',
                          color: row.piotroskiFScore >= 7 ? 'var(--positive-ink)' : row.piotroskiFScore >= 5 ? 'var(--warning-ink)' : 'var(--negative-ink)',
                        }}
                      >
                        {row.piotroskiFScore}/9
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1">
                        {row.etfMemberships.slice(0, 4).map((m) => (
                          <span
                            key={m.etfTicker}
                            className="font-mono-num text-[11px] px-1.5 py-0.5 rounded border"
                            style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                          >
                            {m.etfTicker}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
                        style={{ background: badge.bg, color: badge.ink }}
                      >
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
                    No developed-market value securities match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

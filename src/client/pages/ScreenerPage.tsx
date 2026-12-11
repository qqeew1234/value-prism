import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, RotateCcw, ArrowUpDown, Star, Copy, Check, GitCompareArrows, Sparkles } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { useAuth } from '@/client/lib/auth';
import { fetchJson } from '@/client/lib/api';
import { cachedFetchJson, peekCachedJson } from '@/client/lib/apiCache';
import { ErrorState } from '@/client/components/AsyncState';
import { ThesisBadge } from '@/client/components/thesis/ThesisBadge';
import { formatCurrencyValue, formatMultiple, formatPct } from '@/shared/currency';
import type { RegionGroup, ValueStyleTag } from '@/shared/types';
import type { ScreenerRow } from '@/worker/db/repository';

import { ALLOWED_COUNTRY_CODES } from '@/shared/allowlist';

const COUNTRIES = [...ALLOWED_COUNTRY_CODES];
const PAGE_SIZE = 25;
const ANCHOR_ETFS = ['IWVL', 'XDEV', 'EFV', 'VLUE', 'VTV', 'DFIV', 'AVDV'];
const REGIONS: RegionGroup[] = ['North America', 'Western Europe', 'Asia-Pacific'];
const GICS_SECTORS = [
  'Financials',
  'Energy',
  'Industrials',
  'Information Technology',
  'Health Care',
  'Consumer Discretionary',
  'Consumer Staples',
  'Materials',
  'Communication Services',
  'Utilities',
];
const VALUE_STYLES: Array<{ id: ValueStyleTag; labelKey: string }> = [
  { id: 'sector_relative_value', labelKey: 'style.sectorRelative' },
  { id: 'deep_absolute_value', labelKey: 'style.deepValue' },
  { id: 'small_cap_value', labelKey: 'style.smallCap' },
  { id: 'cap_weighted_value', labelKey: 'style.capWeighted' },
  { id: 'consensus_global_value', labelKey: 'style.consensus' },
];

interface ScreenerPreset {
  id: string;
  label: string;
  apply: {
    countries?: string[];
    etfs?: string[];
    minFScore?: number;
    maxFwdPe?: string;
    maxPb?: string;
    minShareholderYield?: string;
    minOverlap?: number;
  };
}

const VALUE_PRESETS: ScreenerPreset[] = [
  { id: 'deep-quality', label: 'Deep Value Quality (P/E≤11 · F≥7)', apply: { maxFwdPe: '11', minFScore: 7 } },
  { id: 'high-yield', label: 'High Shareholder Yield (≥6%)', apply: { minShareholderYield: '6' } },
  { id: 'consensus', label: 'Consensus Global (≥3 ETFs)', apply: { minOverlap: 3 } },
  { id: 'japan-gov', label: 'Japan Governance Value', apply: { countries: ['JP'], minFScore: 6 } },
  { id: 'small-cap', label: 'Small-Cap Value (AVDV)', apply: { etfs: ['AVDV'] } },
  { id: 'low-pb', label: 'Low P/B (≤1.2x · F≥6)', apply: { maxPb: '1.2', minFScore: 6 } },
];

interface ScreenerFilterValues {
  countries: string[];
  regions: RegionGroup[];
  sectors: string[];
  etfs: string[];
  styles: ValueStyleTag[];
  minFScore: number;
  minOverlap: number;
  maxFwdPe: string;
  maxPb: string;
  minFcfYield: string;
  minShareholderYield: string;
  thesisStatus: string;
  currency: 'NATIVE' | 'USD';
  sortBy: string;
  sortDir: 'asc' | 'desc';
  q: string;
}

/**
 * Single builder for both the shareable URL (defaults omitted) and the API query
 * (defaults materialized, pagination/watchlist included).
 */
function buildScreenerParams(
  v: ScreenerFilterValues,
  opts: { omitDefaults: boolean; watchlistOnly?: boolean; page?: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (v.countries.length) params.set('countries', v.countries.join(','));
  if (v.regions.length) params.set('regions', v.regions.join(','));
  if (v.sectors.length) params.set('sectors', v.sectors.join(','));
  if (v.etfs.length) params.set('etfs', v.etfs.join(','));
  if (v.styles.length) params.set('styles', v.styles.join(','));
  if (v.minFScore > 0) params.set('minFScore', String(v.minFScore));
  if (v.minOverlap > 0) params.set('minOverlap', String(v.minOverlap));
  if (v.maxFwdPe) params.set('maxFwdPe', v.maxFwdPe);
  if (v.maxPb) params.set('maxPb', v.maxPb);
  if (v.minFcfYield) params.set('minFcfYield', v.minFcfYield);
  if (v.minShareholderYield) params.set('minShareholderYield', v.minShareholderYield);
  if (v.thesisStatus) params.set('thesisStatus', v.thesisStatus);
  if (!opts.omitDefaults || v.currency !== 'NATIVE') params.set('currency', v.currency);
  if (!opts.omitDefaults || v.sortBy !== 'marketCapUsdBillions') params.set('sortBy', v.sortBy);
  if (!opts.omitDefaults || v.sortDir !== 'desc') params.set('sortDir', v.sortDir);
  if (v.q.trim()) params.set('q', v.q.trim());
  if (!opts.omitDefaults) {
    if (opts.watchlistOnly) params.set('watchlistOnly', 'true');
    params.set('limit', String(PAGE_SIZE));
    params.set('offset', String((opts.page ?? 0) * PAGE_SIZE));
  }
  return params;
}

export function ScreenerPage() {
  const { t } = useI18n();
  const { watchlistFigis, toggleWatchlist } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [watchlistOnly, setWatchlistOnly] = useState(false);

  const [selectedCountries, setSelectedCountries] = useState<string[]>(() => {
    const initial = searchParams.get('countries');
    return initial ? initial.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : [];
  });
  const [selectedRegions, setSelectedRegions] = useState<RegionGroup[]>(() => {
    const initial = searchParams.get('regions');
    return initial ? (initial.split(',').map((s) => s.trim()).filter(Boolean) as RegionGroup[]) : [];
  });
  const [selectedSectors, setSelectedSectors] = useState<string[]>(() => {
    const initial = searchParams.get('sectors');
    return initial ? initial.split(',').map((s) => s.trim()).filter(Boolean) : [];
  });
  const [selectedEtfs, setSelectedEtfs] = useState<string[]>(() => {
    const initial = searchParams.get('etfs');
    return initial ? initial.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : [];
  });

  const urlEtfsParam = searchParams.get('etfs');
  useEffect(() => {
    if (urlEtfsParam !== null) {
      setSelectedEtfs(urlEtfsParam.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean));
    }
  }, [urlEtfsParam]);
  const [selectedStyles, setSelectedStyles] = useState<ValueStyleTag[]>(() => {
    const initial = searchParams.get('styles');
    return initial ? (initial.split(',').map((s) => s.trim()).filter(Boolean) as ValueStyleTag[]) : [];
  });
  const [minFScore, setMinFScore] = useState<number>(() => Number(searchParams.get('minFScore') ?? 0) || 0);
  const [minOverlap, setMinOverlap] = useState<number>(() => Number(searchParams.get('minOverlap') ?? 0) || 0);
  const [maxFwdPe, setMaxFwdPe] = useState<string>(() => searchParams.get('maxFwdPe') ?? '');
  const [maxPb, setMaxPb] = useState<string>(() => searchParams.get('maxPb') ?? '');
  const [minFcfYield, setMinFcfYield] = useState<string>(() => searchParams.get('minFcfYield') ?? '');
  const [minShareholderYield, setMinShareholderYield] = useState<string>(() => searchParams.get('minShareholderYield') ?? '');
  const [thesisStatus, setThesisStatus] = useState<string>(() => searchParams.get('thesisStatus') ?? '');
  const [currency, setCurrency] = useState<'NATIVE' | 'USD'>(() =>
    searchParams.get('currency') === 'USD' ? 'USD' : 'NATIVE',
  );
  const [sortBy, setSortBy] = useState<string>(() => searchParams.get('sortBy') ?? 'marketCapUsdBillions');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(() =>
    searchParams.get('sortDir') === 'asc' ? 'asc' : 'desc',
  );
  const [q, setQ] = useState(() => searchParams.get('q') ?? '');
  const [debouncedQ, setDebouncedQ] = useState(() => searchParams.get('q') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [rows, setRows] = useState<ScreenerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [compareFigis, setCompareFigis] = useState<string[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setPage(0);
  }, [
    selectedCountries,
    selectedRegions,
    selectedSectors,
    selectedEtfs,
    selectedStyles,
    minFScore,
    minOverlap,
    maxFwdPe,
    maxPb,
    minFcfYield,
    minShareholderYield,
    thesisStatus,
    currency,
    sortBy,
    sortDir,
    q,
    watchlistOnly,
  ]);

  const filterValues = useMemo<ScreenerFilterValues>(
    () => ({
      countries: selectedCountries,
      regions: selectedRegions,
      sectors: selectedSectors,
      etfs: selectedEtfs,
      styles: selectedStyles,
      minFScore,
      minOverlap,
      maxFwdPe,
      maxPb,
      minFcfYield,
      minShareholderYield,
      thesisStatus,
      currency,
      sortBy,
      sortDir,
      q,
    }),
    [
      selectedCountries,
      selectedRegions,
      selectedSectors,
      selectedEtfs,
      selectedStyles,
      minFScore,
      minOverlap,
      maxFwdPe,
      maxPb,
      minFcfYield,
      minShareholderYield,
      thesisStatus,
      currency,
      sortBy,
      sortDir,
      q,
    ],
  );

  // Sync only non-default filters into the URL so links like /screener?etfs=IWVL stay clean and shareable.
  useEffect(() => {
    const nextUrl = buildScreenerParams(filterValues, { omitDefaults: true });
    if (nextUrl.toString() !== searchParams.toString()) {
      setSearchParams(nextUrl, { replace: true });
    }
  }, [filterValues, searchParams, setSearchParams]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    const invalidNumeric = [
      filterValues.maxFwdPe,
      filterValues.maxPb,
      filterValues.minFcfYield,
      filterValues.minShareholderYield,
    ].some(
      (v) => v.trim() !== '' && !Number.isFinite(Number(v)),
    );
    if (invalidNumeric) {
      setError('Enter valid numeric values for the quantitative filters.');
      setLoading(false);
      return;
    }
    setError(null);

    const params = buildScreenerParams(
      { ...filterValues, q: debouncedQ },
      { omitDefaults: false, watchlistOnly, page },
    );

    const url = `/api/screener?${params.toString()}`;
    const cached = !watchlistOnly ? peekCachedJson<{ rows?: ScreenerRow[]; totalCount?: number }>(url) : null;
    if (cached) {
      setRows(cached.rows ?? []);
      setTotalCount(cached.totalCount ?? (cached.rows?.length ?? 0));
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const req = watchlistOnly
      ? fetchJson<{ rows?: ScreenerRow[]; totalCount?: number }>(url)
      : cachedFetchJson<{ rows?: ScreenerRow[]; totalCount?: number }>(url);
    req
      .then((data) => {
        if (cancelled) return;
        setRows(data.rows ?? []);
        setTotalCount(data.totalCount ?? (data.rows?.length ?? 0));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load screener results.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filterValues, debouncedQ, page, watchlistOnly, retryCount]);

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
    setSelectedRegions([]);
    setSelectedSectors([]);
    setSelectedEtfs([]);
    setSelectedStyles([]);
    setMinFScore(0);
    setMinOverlap(0);
    setMaxFwdPe('');
    setMaxPb('');
    setMinFcfYield('');
    setMinShareholderYield('');
    setThesisStatus('');
    setQ('');
    setWatchlistOnly(false);
  };

  const applyPreset = (preset: ScreenerPreset) => {
    resetAll();
    if (preset.apply.countries) setSelectedCountries(preset.apply.countries);
    if (preset.apply.etfs) setSelectedEtfs(preset.apply.etfs);
    if (preset.apply.minFScore !== undefined) setMinFScore(preset.apply.minFScore);
    if (preset.apply.maxFwdPe !== undefined) setMaxFwdPe(preset.apply.maxFwdPe);
    if (preset.apply.maxPb !== undefined) setMaxPb(preset.apply.maxPb);
    if (preset.apply.minShareholderYield !== undefined) setMinShareholderYield(preset.apply.minShareholderYield);
    if (preset.apply.minOverlap !== undefined) setMinOverlap(preset.apply.minOverlap);
  };

  const toggleCompareFigi = (figi: string) => {
    setCompareFigis((prev) => {
      if (prev.includes(figi)) return prev.filter((f) => f !== figi);
      if (prev.length >= 4) return prev;
      return [...prev, figi];
    });
  };

  const copyFilterLink = () => {
    try {
      void navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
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
                aria-pressed={currency === ccy}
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
            aria-pressed={watchlistOnly}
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
            onClick={copyFilterLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-secondary)' }}
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--positive)' }} /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? t('compare.copied') : t('screener.copyLink')}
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
        {/* One-Click Common Value Presets */}
        <div className="flex flex-wrap items-center gap-2 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider mr-1" style={{ color: 'var(--ink-muted)' }}>
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
            {t('screener.presets')}:
          </span>
          {VALUE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer transition-colors hover:opacity-85"
              style={{
                background: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--ink-primary)',
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="screener-search" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.searchLabel')}
            </label>
            <input
              id="screener-search"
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
                  aria-pressed={minFScore === score}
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
            <label htmlFor="screener-max-pe" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.maxFwdPe')}
            </label>
            <input
              id="screener-max-pe"
              type="number"
              step="0.5"
              aria-invalid={error !== null && maxFwdPe.trim() !== '' && !Number.isFinite(Number(maxFwdPe)) ? true : undefined}
              value={maxFwdPe}
              onChange={(e) => setMaxFwdPe(e.target.value)}
              placeholder={t('screener.pePlaceholder')}
              className="w-full px-3 py-2 rounded-lg border text-sm font-mono-num outline-none"
              style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            />
          </div>

          <div>
            <label htmlFor="screener-thesis" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.thesisLabel')}
            </label>
            <select
              id="screener-thesis"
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

        {/* Extended Quantitative Filters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <label htmlFor="screener-max-pb" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.maxPb')}
            </label>
            <input
              id="screener-max-pb"
              type="number"
              step="0.1"
              aria-invalid={error !== null && maxPb.trim() !== '' && !Number.isFinite(Number(maxPb)) ? true : undefined}
              value={maxPb}
              onChange={(e) => setMaxPb(e.target.value)}
              placeholder="e.g., 1.5"
              className="w-full px-3 py-2 rounded-lg border text-sm font-mono-num outline-none"
              style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            />
          </div>

          <div>
            <label htmlFor="screener-min-fcf" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.minFcfYield')}
            </label>
            <input
              id="screener-min-fcf"
              type="number"
              step="0.5"
              aria-invalid={error !== null && minFcfYield.trim() !== '' && !Number.isFinite(Number(minFcfYield)) ? true : undefined}
              value={minFcfYield}
              onChange={(e) => setMinFcfYield(e.target.value)}
              placeholder="e.g., 5.0"
              className="w-full px-3 py-2 rounded-lg border text-sm font-mono-num outline-none"
              style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            />
          </div>

          <div>
            <label htmlFor="screener-min-sh" className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.minShYield')}
            </label>
            <input
              id="screener-min-sh"
              type="number"
              step="0.5"
              aria-invalid={error !== null && minShareholderYield.trim() !== '' && !Number.isFinite(Number(minShareholderYield)) ? true : undefined}
              value={minShareholderYield}
              onChange={(e) => setMinShareholderYield(e.target.value)}
              placeholder="e.g., 6.0"
              className="w-full px-3 py-2 rounded-lg border text-sm font-mono-num outline-none"
              style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.minOverlap')}
            </label>
            <div className="flex gap-1.5">
              {[0, 2, 3, 4].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  aria-pressed={minOverlap === cnt}
                  onClick={() => setMinOverlap(cnt)}
                  className="flex-1 py-2 rounded-lg border text-xs font-mono-num font-semibold cursor-pointer"
                  style={{
                    background: minOverlap === cnt ? 'var(--accent-blue-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: minOverlap === cnt ? 'var(--accent-blue-border)' : 'var(--border-subtle)',
                    color: minOverlap === cnt ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                  }}
                >
                  {cnt === 0 ? t('common.all') : `≥ ${cnt}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.regions')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {REGIONS.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => toggleItem(selectedRegions, reg, setSelectedRegions)}
                  className="px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer"
                  style={{
                    background: selectedRegions.includes(reg) ? 'var(--positive-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: selectedRegions.includes(reg) ? 'var(--positive)' : 'var(--border-subtle)',
                    color: selectedRegions.includes(reg) ? 'var(--positive-ink)' : 'var(--ink-secondary)',
                  }}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              {t('screener.sectors')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GICS_SECTORS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => toggleItem(selectedSectors, sec, setSelectedSectors)}
                  className="px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer"
                  style={{
                    background: selectedSectors.includes(sec) ? 'var(--accent-blue-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: selectedSectors.includes(sec) ? 'var(--accent-blue-border)' : 'var(--border-subtle)',
                    color: selectedSectors.includes(sec) ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                  }}
                >
                  {sec}
                </button>
              ))}
            </div>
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

      {error && (
        <ErrorState compact message={error} onRetry={() => setRetryCount((c) => c + 1)} />
      )}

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
                const pos = row.dayChangePct >= 0;
                return (
                  <tr
                    key={row.shareClassFigi}
                    className="transition-colors hover:opacity-95"
                    style={{ height: 56 }}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={compareFigis.includes(row.shareClassFigi)}
                          disabled={!compareFigis.includes(row.shareClassFigi) && compareFigis.length >= 4}
                          onChange={() => toggleCompareFigi(row.shareClassFigi)}
                          aria-label={`Select ${row.name} for comparison`}
                          className="mt-1.5 rounded cursor-pointer accent-blue-600"
                        />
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
                      <ThesisBadge status={row.thesisStatus} />
                    </td>
                  </tr>
                );
              })}
              {!loading && !error && rows.length === 0 && (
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

      {/* Floating Compare Action Bar */}
      {compareFigis.length > 0 && (
        <div
          className="sticky bottom-4 z-30 rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--accent-blue-border)',
            boxShadow: '0 10px 30px rgba(15, 23, 42, 0.18)',
          }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
            <GitCompareArrows className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
            <span>
              {compareFigis.length} / 4 selected for Side-by-Side Comparison
              {compareFigis.length < 2 ? ' (select at least 2)' : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareFigis([])}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-secondary)' }}
            >
              Clear
            </button>
            {compareFigis.length >= 2 && (
              <Link
                to={`/compare?figis=${encodeURIComponent(compareFigis.join(','))}`}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white"
                style={{ background: 'var(--accent-blue)' }}
              >
                <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                {t('screener.compareSelected')} ({compareFigis.length})
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

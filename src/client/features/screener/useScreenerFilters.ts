import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { RegionGroup, ValueStyleTag } from '@/shared/types';
import { buildScreenerParams } from './screener.params';
import type { ScreenerFilterValues, ScreenerPreset } from './screener.types';

/**
 * All screener filter state, URL synchronization, and filter-mutating actions.
 * State initializers and effect dependency arrays are preserved verbatim from the
 * original page component so URL/debounce/page-reset behavior cannot drift.
 */
export function useScreenerFilters() {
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
  const [page, setPage] = useState(0);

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

  return {
    values: filterValues,
    debouncedQ,
    watchlistOnly,
    setWatchlistOnly,
    page,
    setPage,
    selectedCountries,
    setSelectedCountries,
    selectedRegions,
    setSelectedRegions,
    selectedSectors,
    setSelectedSectors,
    selectedEtfs,
    setSelectedEtfs,
    selectedStyles,
    setSelectedStyles,
    minFScore,
    setMinFScore,
    minOverlap,
    setMinOverlap,
    maxFwdPe,
    setMaxFwdPe,
    maxPb,
    setMaxPb,
    minFcfYield,
    setMinFcfYield,
    minShareholderYield,
    setMinShareholderYield,
    thesisStatus,
    setThesisStatus,
    currency,
    setCurrency,
    sortBy,
    sortDir,
    q,
    setQ,
    toggleItem,
    handleSort,
    resetAll,
    applyPreset,
  };
}

export type ScreenerFilterControls = ReturnType<typeof useScreenerFilters>;

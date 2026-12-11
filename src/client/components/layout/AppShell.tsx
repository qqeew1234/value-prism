import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  SlidersHorizontal,
  GitCompareArrows,
  Layers,
  Newspaper,
  RefreshCw,
  Search,
  Sun,
  Moon,
  Languages,
  X,
  ExternalLink,
  UserCheck,
  PowerOff,
} from 'lucide-react';
import { useTheme } from '@/client/lib/theme';
import { useI18n } from '@/client/lib/i18n';
import { useAuth } from '@/client/lib/auth';
import { fetchJson } from '@/client/lib/api';
import { useApiResource } from '@/client/lib/useApiResource';
import {
  PUBLISHER_EXCLUSION_DISCLAIMER,
  TRADINGVIEW_ATTRIBUTION_URL,
  UNIVERSE_ATTRIBUTION_NOTICE,
} from '@/shared/compliance';
import { formatPct } from '@/shared/currency';
import type { AnchorEtf, SearchEtfHit } from '@/shared/types';

interface QuickSearchRow {
  shareClassFigi: string;
  name: string;
  countryCode: string;
  gicsSector: string;
  primaryTicker: string;
  primaryMic: string;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { locale, toggleLocale, t } = useI18n();
  const { authenticated, user, geminiEnabled, authError, signInAsTier, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    const isEtfDetail = path.startsWith('/etfs/');
    const isStockDetail = path.startsWith('/stocks/');
    const known =
      path === '/' ||
      path === '/screener' ||
      path === '/compare' ||
      path === '/etfs' ||
      isEtfDetail ||
      path === '/wire' ||
      path === '/sync' ||
      isStockDetail;
    const label = !known
      ? 'Page Not Found'
      : path.startsWith('/screener')
        ? t('nav.screener')
        : path.startsWith('/compare')
          ? t('nav.compare')
          : isStockDetail
            ? t('route.workbench')
            : path.startsWith('/etfs')
              ? t('nav.etfs')
              : path.startsWith('/wire')
                ? t('nav.wire')
                : path.startsWith('/sync')
                  ? t('nav.syncStatus')
                  : t('nav.pulse');
    document.title = `Value Prism — ${label}`;

    // Per-route canonical + meta description. The static index.html canonical points at "/",
    // which would tell crawlers every route duplicates the home page; keep it self-referencing.
    const canonicalUrl = `https://valueprism.yunyun.page${path === '/' ? '/' : path}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    const etfTicker = isEtfDetail ? path.slice('/etfs/'.length).toUpperCase() : null;
    const description = !known
      ? 'This page does not exist in the Value Prism terminal.'
      : path === '/screener'
        ? 'Filter 23 developed-market value equities by valuation, Piotroski F-Score, shareholder yield, ETF overlap and thesis status.'
        : path === '/compare'
          ? 'Compare up to 4 developed-market value equities side by side with normalized returns and factor medians.'
          : path === '/etfs'
            ? 'The 7 anchor global value ETFs compared: sector/country breakdowns, pairwise overlap, rebalancing diffs and look-through X-Ray.'
            : isEtfDetail
              ? `${etfTicker} anchor ETF holdings, sector and country breakdowns, and recent rebalancing events across 23 developed markets.`
              : isStockDetail
                ? 'Value-trap workbench: multi-exchange listings, sector-relative factor percentiles, Piotroski signals, filings and catalyst news.'
                : path === '/wire'
                  ? 'Primary regulatory filings (SEC EDGAR, JP EDINET, UK RNS, EU) and deduplicated catalyst news clusters for developed value equities.'
                  : path === '/sync'
                    ? 'Per-source sync health, quotas and last-run evidence for every Value Prism ingestion pipeline.'
                    : 'Value Prism tracks the union of 7 global developed-market value ETFs across 23 MSCI World markets — prices, filings, catalysts, and impersonal AI value-trap research.';
    let metaDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDescription) {
      metaDescription = document.createElement('meta');
      metaDescription.name = 'description';
      document.head.appendChild(metaDescription);
    }
    metaDescription.content = description;

    // Keep social/SEO cards in sync with the route too — the static shell's
    // og:* tags describe the home page, so without this every shared link
    // (e.g. /etfs/IWVL) unfurls as the generic landing page.
    const pageTitle = document.title;
    const upsertMeta = (selector: string, attr: string, key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = content;
    };
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', pageTitle);
    upsertMeta('meta[property="og:description"]', 'property', 'og:description', description);
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
    upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  }, [location.pathname, t]);

  const { data: ribbonData } = useApiResource<{
    etfs?: Array<Pick<AnchorEtf, 'ticker' | 'name' | 'priceUsd' | 'dayChangePct' | 'weightedPe'>>;
  }>('/api/anchor-etfs');
  const etfs = ribbonData?.etfs ?? [];
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchRows, setSearchRows] = useState<QuickSearchRow[]>([]);
  const [searchEtfHits, setSearchEtfHits] = useState<SearchEtfHit[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeSearchIdx, setActiveSearchIdx] = useState(0);
  const searchTriggerRef = useRef<HTMLButtonElement | null>(null);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery('');
    searchTriggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchJson<{ hits?: QuickSearchRow[]; etfHits?: SearchEtfHit[] }>(
        `/api/search?q=${encodeURIComponent(searchQuery.trim())}&limit=12`,
        { signal: controller.signal },
      )
        .then((data) => {
          setSearchRows(data.hits ?? []);
          setSearchEtfHits(data.etfHits ?? []);
          setSearchError(null);
          setActiveSearchIdx(0);
        })
        .catch((err: unknown) => {
          if (err instanceof Error && err.name === 'AbortError') return;
          setSearchRows([]);
          setSearchEtfHits([]);
          setSearchError(err instanceof Error ? err.message : 'Search failed.');
        });
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchOpen, searchQuery]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        closeSearch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeSearch]);

  const filteredSearch = searchRows;
  const totalSearchItems = searchEtfHits.length + filteredSearch.length;

  const navigateSearchItem = (index: number) => {
    if (index < searchEtfHits.length) {
      const etfHit = searchEtfHits[index];
      if (!etfHit) return;
      closeSearch();
      navigate(`/etfs/${etfHit.ticker}`);
      return;
    }
    const secHit = filteredSearch[index - searchEtfHits.length];
    if (!secHit) return;
    closeSearch();
    navigate(`/stocks/${secHit.shareClassFigi}`);
  };

  const navItems = [
    { to: '/', label: t('nav.pulse'), icon: Activity, end: true },
    { to: '/screener', label: t('nav.screener'), icon: SlidersHorizontal, end: false },
    { to: '/compare', label: t('nav.compare'), icon: GitCompareArrows, end: false },
    { to: '/etfs', label: t('nav.etfs'), icon: Layers, end: false },
    { to: '/wire', label: t('nav.wire'), icon: Newspaper, end: false },
    { to: '/sync', label: t('nav.syncStatus'), icon: RefreshCw, end: false },
  ];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}>
      {/* Top 7-Anchor ETF Ticker Ribbon */}
      <div
        className="border-b overflow-x-auto"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-10 flex items-center gap-5 whitespace-nowrap text-xs">
          <span className="font-semibold uppercase tracking-wider shrink-0" style={{ color: 'var(--ink-muted)' }}>
            {t('shell.anchorRibbon')}
          </span>
          {etfs.map((etf) => {
            const pos = etf.dayChangePct >= 0;
            return (
              <Link
                key={etf.ticker}
                to={`/etfs/${etf.ticker}`}
                className="inline-flex items-center gap-2 hover:opacity-80 transition-opacity"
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
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  P/E {etf.weightedPe.toFixed(1)}x
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Main Sticky Navigation */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-sm"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <polygon points="14,2 26,24 2,24" fill="var(--accent-blue-soft)" stroke="var(--accent-blue)" strokeWidth="2" strokeLinejoin="round" />
                <line x1="14" y1="2" x2="14" y2="24" stroke="var(--accent-blue)" strokeWidth="1.5" strokeOpacity="0.65" />
                <line x1="14" y1="13" x2="23" y2="20" stroke="var(--positive)" strokeWidth="1.75" />
                <line x1="14" y1="13" x2="5" y2="20" stroke="var(--accent-ai)" strokeWidth="1.75" />
              </svg>
              <div className="leading-tight">
                <div className="text-base font-bold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                  Value Prism
                </div>
                <div className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                  Developed Value Terminal
                </div>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
              {navItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive ? 'font-semibold' : ''
                    }`
                  }
                  style={({ isActive }) => ({
                    background: isActive ? 'var(--accent-blue-soft)' : 'transparent',
                    color: isActive ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                  })}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {!geminiEnabled && (
              <span
                className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-num font-semibold"
                style={{
                  background: 'var(--warning-soft)',
                  borderColor: 'var(--warning)',
                  color: 'var(--warning-ink)',
                }}
                title="GEMINI_ENABLED=false — Outbound Gemini API calls are disabled"
              >
                <PowerOff className="w-3 h-3" aria-hidden="true" />
                Gemini API: OFF
              </span>
            )}

            <button
              ref={searchTriggerRef}
              type="button"
              aria-haspopup="dialog"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm cursor-pointer transition-colors"
              style={{
                background: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--ink-secondary)',
              }}
              aria-label="Open quick equity search"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span className="hidden lg:inline">{t('nav.search')}</span>
              <kbd
                className="hidden sm:inline px-1.5 py-0.5 text-[11px] font-mono-num rounded border"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
              >
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!authenticated) {
                  void signInAsTier('free');
                } else if (user?.tier === 'free') {
                  void signInAsTier('pro');
                } else {
                  void signOut();
                }
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
              style={{
                background: authenticated ? 'var(--accent-blue-soft)' : 'var(--bg-surface)',
                borderColor: authenticated ? 'var(--accent-blue-border)' : 'var(--border-default)',
                color: authenticated ? 'var(--accent-blue)' : 'var(--ink-secondary)',
              }}
              title="Cycle demo session tier: Guest → Free (5/day) → Pro (50/day)"
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{!authenticated ? 'Guest' : user?.tier === 'pro' ? 'Pro (50/d)' : 'Free (5/d)'}</span>
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                color: 'var(--ink-secondary)',
              }}
              aria-label="Toggle UI language between English and Korean"
            >
              <Languages className="w-4 h-4" aria-hidden="true" />
              <span>{locale === 'en' ? 'EN' : 'KO'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border cursor-pointer transition-colors"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                color: 'var(--ink-secondary)',
              }}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div
          className="flex md:hidden items-center justify-start sm:justify-around gap-1 overflow-x-auto border-t px-2 py-1.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0"
              style={({ isActive }) => ({
                background: isActive ? 'var(--accent-blue-soft)' : 'transparent',
                color: isActive ? 'var(--accent-blue)' : 'var(--ink-secondary)',
              })}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </header>

      {authError && (
        <div
          role="alert"
          className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-3 text-xs font-medium"
          style={{ color: 'var(--negative-ink)' }}
        >
          {authError}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">{children}</main>

      {/* Mandatory Global Compliance Footer */}
      <footer
        className="border-t mt-10 py-6 text-xs"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              Value Prism · Cloudflare Workers + D1 + KV · Strict 23 Developed Markets Allowlist
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={TRADINGVIEW_ATTRIBUTION_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
                style={{ color: 'var(--accent-blue)' }}
              >
                Charts powered by TradingView Lightweight Charts™ v5
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <span>FX Reference: Frankfurter API v2 (ECB)</span>
              <span>Filings: SEC EDGAR · Japan FSA EDINET v2</span>
            </div>
          </div>
          <p className="leading-relaxed">{UNIVERSE_ATTRIBUTION_NOTICE}</p>
          <p className="leading-relaxed">{PUBLISHER_EXCLUSION_DISCLAIMER}</p>
        </div>
      </footer>

      {/* Quick Search Modal (Ctrl/Cmd + K) */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('nav.search')}
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4"
          style={{ background: 'rgba(15, 23, 42, 0.45)' }}
          onClick={closeSearch}
        >
          <div
            className="w-full max-w-lg rounded-xl border overflow-hidden"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              boxShadow: '0 20px 45px rgba(15, 23, 42, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <Search className="w-4 h-4" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
              <input
                type="text"
                autoFocus
                role="combobox"
                aria-expanded={true}
                aria-controls="quick-search-results"
                aria-activedescendant={
                  totalSearchItems > 0 ? `quick-search-option-${activeSearchIdx}` : undefined
                }
                aria-label={t('nav.search')}
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && totalSearchItems > 0) {
                    e.preventDefault();
                    setActiveSearchIdx((idx) => (idx + 1) % totalSearchItems);
                  } else if (e.key === 'ArrowUp' && totalSearchItems > 0) {
                    e.preventDefault();
                    setActiveSearchIdx((idx) => (idx - 1 + totalSearchItems) % totalSearchItems);
                  } else if (e.key === 'Enter' && totalSearchItems > 0) {
                    e.preventDefault();
                    navigateSearchItem(activeSearchIdx);
                  }
                }}
                placeholder={t('nav.search')}
                className="flex-1 bg-transparent text-sm outline-none"
                style={{ color: 'var(--ink-primary)' }}
              />
              <button
                type="button"
                onClick={closeSearch}
                className="p-1 rounded cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              id="quick-search-results"
              role="listbox"
              aria-label={t('nav.search')}
              className="max-h-96 overflow-y-auto divide-y"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {searchEtfHits.length > 0 && (
                <div>
                  <div
                    className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider"
                    style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-muted)' }}
                  >
                    {t('nav.etfs')}
                  </div>
                  {searchEtfHits.map((etfHit, idx) => (
                    <button
                      key={etfHit.ticker}
                      id={`quick-search-option-${idx}`}
                      role="option"
                      aria-selected={activeSearchIdx === idx}
                      type="button"
                      onMouseEnter={() => setActiveSearchIdx(idx)}
                      onClick={() => navigateSearchItem(idx)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-left cursor-pointer transition-colors"
                      style={{
                        background: activeSearchIdx === idx ? 'var(--accent-blue-soft)' : 'var(--bg-surface)',
                      }}
                    >
                      <div>
                        <div className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                          <span className="font-mono-num mr-2" style={{ color: 'var(--accent-blue)' }}>
                            {etfHit.ticker}
                          </span>
                          {etfHit.name}
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                          {etfHit.issuer} · {etfHit.strategyType.replace(/_/g, ' ')}
                        </div>
                      </div>
                      <span className="font-mono-num text-xs" style={{ color: 'var(--ink-muted)' }}>
                        P/E {etfHit.weightedPe.toFixed(1)}x
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {filteredSearch.map((row, idx) => {
                const flatIdx = searchEtfHits.length + idx;
                return (
                  <button
                    key={row.shareClassFigi}
                    id={`quick-search-option-${flatIdx}`}
                    role="option"
                    aria-selected={activeSearchIdx === flatIdx}
                    type="button"
                    onMouseEnter={() => setActiveSearchIdx(flatIdx)}
                    onClick={() => navigateSearchItem(flatIdx)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer hover:opacity-90 transition-colors"
                    style={{
                      background: activeSearchIdx === flatIdx ? 'var(--accent-blue-soft)' : 'var(--bg-surface)',
                    }}
                  >
                    <div>
                      <div className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        <span className="font-mono-num mr-2" style={{ color: 'var(--accent-blue)' }}>
                          {row.primaryTicker}
                        </span>
                        {row.name}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                        {row.countryCode} · {row.primaryMic} · {row.gicsSector}
                      </div>
                    </div>
                    <span className="font-mono-num text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {row.shareClassFigi}
                    </span>
                  </button>
                );
              })}
              {searchError ? (
                <div role="alert" className="px-4 py-6 text-center text-sm" style={{ color: 'var(--negative-ink)' }}>
                  {searchError}
                </div>
              ) : totalSearchItems === 0 ? (
                <div className="px-4 py-6 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
                  {t('shell.noSearchMatch')}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

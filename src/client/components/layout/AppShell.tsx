import { useEffect, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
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
  ExternalLink,
  UserCheck,
} from 'lucide-react';
import { useTheme } from '@/client/lib/theme';
import { useI18n } from '@/client/lib/i18n';
import { useAuth } from '@/client/lib/auth';
import {
  PUBLISHER_EXCLUSION_DISCLAIMER,
  TRADINGVIEW_ATTRIBUTION_URL,
  UNIVERSE_ATTRIBUTION_NOTICE,
} from '@/shared/compliance';
import { QuickSearchModal } from './QuickSearchModal';
import { useQuickSearch } from './useQuickSearch';

/** Faceted prism brand mark (deep navy core refracting to prism blue). */
function PrismMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <path d="M16 3L28 14L16 29L4 14L16 3Z" fill="#1E3A8A" />
      <path d="M16 3L28 14H16V3Z" fill="#60A5FA" />
      <path d="M16 3L4 14H16V3Z" fill="#3B82F6" />
      <path d="M16 14H28L16 29V14Z" fill="#2563EB" />
      <path d="M16 14H4L16 29V14Z" fill="#1D4ED8" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { locale, toggleLocale, t } = useI18n();
  const { authenticated, user, authError, signInAsTier, signOut } = useAuth();
  const location = useLocation();
  const quickSearch = useQuickSearch();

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

  const navItems = [
    { to: '/', label: t('nav.pulse'), icon: Activity, end: true },
    { to: '/screener', label: t('nav.screener'), icon: SlidersHorizontal, end: false },
    { to: '/compare', label: t('nav.compare'), icon: GitCompareArrows, end: false },
    { to: '/etfs', label: t('nav.etfs'), icon: Layers, end: false },
    { to: '/wire', label: t('nav.wire'), icon: Newspaper, end: false },
    { to: '/sync', label: t('nav.syncStatus'), icon: RefreshCw, end: false },
  ];

  const path = location.pathname;
  const isHome = path === '/';

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}>
      {/* Left Vertical Icon Rail (~64px wide, Stitch "Command Center" shell).
          Brand at top, primary navigation in the middle, locale/theme at the
          bottom. Hidden below md — the compact header + mobile nav strip
          carry navigation there instead. */}
      <aside
        aria-label="Primary rail navigation"
        className="hidden md:flex flex-col items-center justify-between w-16 shrink-0 sticky top-0 h-screen border-r py-4 z-40 select-none"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
      >
        <div className="flex flex-col items-center gap-3">
          <Link
            to="/"
            aria-label="Value Prism Home"
            title="Value Prism — Developed Value Terminal"
            className="flex items-center justify-center w-10 h-10 rounded-xl hover:opacity-90 transition-opacity"
          >
            <PrismMark className="w-8 h-8 shrink-0" />
          </Link>
          <a
            href="https://yunyun.page"
            aria-label="윤윤 서비스 허브로 이동"
            title="윤윤 서비스 허브"
            draggable={false}
            className="inline-flex items-center justify-center w-7 h-7 rounded-md opacity-[0.78] hover:opacity-100 transition-opacity"
          >
            <img
              src={theme === 'dark' ? 'https://yunyun.page/logo-mark.svg' : 'https://yunyun.page/favicon.svg'}
              alt=""
              width="24"
              height="24"
              draggable={false}
              className="block w-6 h-6 rounded select-none [-webkit-user-drag:none]"
            />
          </a>
        </div>

        <nav aria-label="Main navigation" className="flex flex-col items-center gap-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center w-11 h-11 rounded-xl transition-colors hover:bg-[var(--bg-surface-hover)] ${
                  isActive ? 'font-semibold' : 'font-medium'
                }`
              }
              style={({ isActive }) => ({
                background: isActive ? 'var(--accent-blue-soft)' : 'transparent',
                color: isActive ? 'var(--accent-blue)' : 'var(--ink-secondary)',
              })}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[9px] mt-0.5 leading-none">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label="Toggle UI language between English and Korean"
            title="Toggle UI language between English and Korean"
            className="inline-flex items-center justify-center w-10 h-9 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--ink-secondary)',
            }}
          >
            <span>{locale === 'en' ? 'EN' : 'KO'}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            className="inline-flex items-center justify-center w-10 h-9 rounded-lg border cursor-pointer transition-colors"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--ink-secondary)',
            }}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Main Right Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Utility Bar */}
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-sm"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
        >
          <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex md:hidden items-center gap-2 shrink-0">
                <PrismMark className="w-7 h-7 shrink-0" />
              </div>
              {isHome ? (
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <h1
                    className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap truncate"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {t('shell.pulseTitle')}
                  </h1>
                  <span
                    className="hidden sm:inline text-xs font-medium whitespace-nowrap"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Value Prism · Developed Value Terminal
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap truncate"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    Value Prism
                  </span>
                  <span
                    className="hidden sm:inline text-xs px-1.5 py-0.5 rounded font-mono-num font-semibold whitespace-nowrap"
                    style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    {path}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                ref={quickSearch.searchTriggerRef}
                type="button"
                aria-haspopup="dialog"
                onClick={() => quickSearch.setSearchOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  background: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--ink-secondary)',
                }}
                aria-label="Open quick equity search"
              >
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline whitespace-nowrap">{t('nav.searchTrigger')}</span>
                <kbd
                  className="hidden sm:inline px-1.5 py-0.5 text-[11px] font-mono-num rounded border whitespace-nowrap"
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
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors hover:opacity-80"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: authenticated ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                }}
                title="Cycle demo session tier: Guest → Free (5/day) → Pro (50/day)"
              >
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{!authenticated ? 'Guest' : user?.tier === 'pro' ? 'Pro (50/d)' : 'Free (5/d)'}</span>
              </button>

              {/* Locale/theme live in the rail on md+; keep mobile reachable. */}
              <button
                type="button"
                onClick={toggleLocale}
                aria-label="Toggle UI language between English and Korean"
                className="inline-flex md:hidden items-center justify-center h-9 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span>{locale === 'en' ? 'EN' : 'KO'}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex md:hidden items-center justify-center w-9 h-9 rounded-lg border cursor-pointer transition-colors"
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
            {navItems.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0"
                style={({ isActive }) => ({
                  background: isActive ? 'var(--accent-blue-soft)' : 'transparent',
                  color: isActive ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                })}
              >
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </header>

        {authError && (
          <div
            role="alert"
            className="max-w-[1560px] w-full mx-auto px-4 sm:px-6 pt-3 text-xs font-medium"
            style={{ color: 'var(--negative-ink)' }}
          >
            {authError}
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 max-w-[1560px] w-full mx-auto px-4 sm:px-6 py-5">{children}</main>

        {/* Mandatory Global Compliance Footer */}
        <footer
          className="border-t mt-6 py-4 text-xs"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
        >
          <div className="max-w-[1560px] mx-auto px-4 sm:px-6 space-y-2.5">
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
      </div>

      {/* Quick Search Modal (Ctrl/Cmd + K) */}
      <QuickSearchModal controls={quickSearch} />
    </div>
  );
}

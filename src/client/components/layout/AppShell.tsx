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
  Languages,
  ExternalLink,
  UserCheck,
  PowerOff,
} from 'lucide-react';
import { useTheme } from '@/client/lib/theme';
import { useI18n } from '@/client/lib/i18n';
import { useAuth } from '@/client/lib/auth';
import { useApiResource } from '@/client/lib/useApiResource';
import {
  PUBLISHER_EXCLUSION_DISCLAIMER,
  TRADINGVIEW_ATTRIBUTION_URL,
  UNIVERSE_ATTRIBUTION_NOTICE,
} from '@/shared/compliance';
import { formatPct } from '@/shared/currency';
import type { AnchorEtf } from '@/shared/types';
import { QuickSearchModal } from './QuickSearchModal';
import { useQuickSearch } from './useQuickSearch';

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { locale, toggleLocale, t } = useI18n();
  const { authenticated, user, geminiEnabled, authError, signInAsTier, signOut } = useAuth();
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

  const { data: ribbonData } = useApiResource<{
    etfs?: Array<Pick<AnchorEtf, 'ticker' | 'name' | 'priceUsd' | 'dayChangePct' | 'weightedPe'>>;
  }>('/api/anchor-etfs');
  const etfs = ribbonData?.etfs ?? [];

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
            {/* Dual-logo brand: [Yunyun hub] | [current service]. The hub mark stays
                muted (opacity 0.78, full on hover/focus) next to the service logo.
                Standard preset at >=640px (32px logos, 18px divider/name, gap-3);
                Compact below 640px (28px logos, 16px divider, text-base, gap-2).
                Both marks share the same width/height attributes and CSS sizes;
                selection/drag are disabled on the whole lockup. */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0 select-none [-webkit-user-drag:none]">
              <a
                href="https://yunyun.page"
                aria-label="윤윤 서비스 허브로 이동"
                draggable={false}
                className="inline-flex items-center shrink-0 select-none [-webkit-user-drag:none] opacity-[0.78] hover:opacity-100 focus-visible:opacity-100 transition-opacity"
              >
                <img
                  src={theme === 'dark' ? 'https://yunyun.page/logo-mark.svg' : 'https://yunyun.page/favicon.svg'}
                  alt=""
                  width="32"
                  height="32"
                  draggable={false}
                  className="block w-7 h-7 sm:w-8 sm:h-8 select-none [-webkit-user-drag:none]"
                  style={{ borderRadius: '6px' }}
                />
              </a>
              <span
                aria-hidden="true"
                className="h-4 sm:h-[18px] shrink-0 select-none"
                style={{ width: '1px', background: 'currentColor', opacity: 0.2 }}
              />
              <Link
                to="/"
                draggable={false}
                className="flex items-center gap-2 sm:gap-3 shrink-0 select-none [-webkit-user-drag:none]"
              >
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 28 28"
                  fill="none"
                  aria-hidden="true"
                  className="block w-7 h-7 sm:w-8 sm:h-8 shrink-0 select-none [-webkit-user-drag:none]"
                >
                  <polygon points="14,2 26,24 2,24" fill="var(--accent-blue-soft)" stroke="var(--accent-blue)" strokeWidth="2" strokeLinejoin="round" />
                  <line x1="14" y1="2" x2="14" y2="24" stroke="var(--accent-blue)" strokeWidth="1.5" strokeOpacity="0.65" />
                  <line x1="14" y1="13" x2="23" y2="20" stroke="var(--positive)" strokeWidth="1.75" />
                  <line x1="14" y1="13" x2="5" y2="20" stroke="var(--accent-ai)" strokeWidth="1.75" />
                </svg>
                <span className="flex flex-col leading-tight">
                  <span className="text-base sm:text-lg font-bold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                    Value Prism
                  </span>
                  {/* Hidden below sm so the dual-logo brand + header actions fit 375px without wrapping. */}
                  <span className="hidden sm:block text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                    Developed Value Terminal
                  </span>
                </span>
              </Link>
            </div>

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
              ref={quickSearch.searchTriggerRef}
              type="button"
              aria-haspopup="dialog"
              onClick={() => quickSearch.setSearchOpen(true)}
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
      <QuickSearchModal controls={quickSearch} />
    </div>
  );
}

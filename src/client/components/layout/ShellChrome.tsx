import type { RefObject } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Search, Sun, Moon, UserCheck, type LucideIcon } from 'lucide-react';
import type { ThemeMode } from '@/client/lib/theme';
import { AnchorRibbon } from './AnchorRibbon';

/**
 * Global header chrome: one sticky global navigation bar (Pulse form) on every
 * route, with per-route anchor-ETF ribbon strips below it.
 */

export interface ShellNavItem {
  readonly to: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly end: boolean;
}

export interface ShellChromeState {
  readonly theme: ThemeMode;
  readonly locale: string;
  readonly navItems: readonly ShellNavItem[];
  readonly onOpenSearch: () => void;
  readonly searchTriggerRef: RefObject<HTMLButtonElement | null>;
  readonly onCycleTier: () => void;
  readonly searchLabel: string;
  readonly tierLabel: string;
  readonly tierActive: boolean;
  readonly onToggleLocale: () => void;
  readonly onToggleTheme: () => void;
}

/** Faceted prism brand mark, blue facets (Pulse hero + lockup headers). */
export function PrismMarkBlue({
  className,
  attrSize = 32,
}: {
  readonly className: string;
  readonly attrSize?: number;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      width={attrSize}
      height={attrSize}
      className={className}
    >
      <path d="M16 3L28 14L16 29L4 14L16 3Z" fill="#1E3A8A" />
      <path d="M16 3L28 14H16V3Z" fill="#60A5FA" />
      <path d="M16 3L4 14H16V3Z" fill="#3B82F6" />
      <path d="M16 14H28L16 29V14Z" fill="#2563EB" />
      <path d="M16 14H4L16 29V14Z" fill="#1D4ED8" />
    </svg>
  );
}

/** Faceted prism brand mark, monochrome zinc facets (sync mobile header). */
export function PrismMarkMono({
  className,
  onDark = false,
}: {
  readonly className: string;
  readonly onDark?: boolean;
}) {
  const fills = onDark
    ? ['#52525B', '#E4E4E7', '#A1A1AA', '#71717A', '#3F3F46']
    : ['#18181B', '#71717A', '#52525B', '#3F3F46', '#27272A'];
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <path d="M16 3L28 14L16 29L4 14L16 3Z" fill={fills[0]} />
      <path d="M16 3L28 14H16V3Z" fill={fills[1]} />
      <path d="M16 3L4 14H16V3Z" fill={fills[2]} />
      <path d="M16 14H28L16 29V14Z" fill={fills[3]} />
      <path d="M16 14H4L16 29V14Z" fill={fills[4]} />
    </svg>
  );
}

/** Yunyun hub mark <img> (theme-switched). */
export function HubMark({
  className,
  theme,
  attrSize = 24,
}: {
  readonly className: string;
  readonly theme: ThemeMode;
  readonly attrSize?: number;
}) {
  return (
    <img
      src={
        theme === 'dark' ? 'https://yunyun.page/logo-mark.svg' : 'https://yunyun.page/favicon.svg'
      }
      alt=""
      width={attrSize}
      height={attrSize}
      draggable={false}
      className={className}
    />
  );
}

/** Dual-logo lockup used by the compare/stocks/etfs headers in Stitch. */
export function BrandLockup({ theme }: { readonly theme: ThemeMode }) {
  return (
    <div className="flex items-center gap-2 sm:gap-3 min-w-0 select-none [-webkit-user-drag:none]">
      <a
        href="https://yunyun.page"
        aria-label="윤윤 서비스 허브로 이동"
        draggable={false}
        className="inline-flex items-center shrink-0 select-none [-webkit-user-drag:none] opacity-[0.78] hover:opacity-100 focus-visible:opacity-100 transition-opacity"
      >
        <HubMark
          theme={theme}
          attrSize={32}
          className="block w-7 h-7 sm:w-8 sm:h-8 select-none [-webkit-user-drag:none]"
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
        className="flex items-center gap-2 sm:gap-3 min-w-0 select-none [-webkit-user-drag:none]"
      >
        <PrismMarkBlue className="block w-7 h-7 sm:w-8 sm:h-8 shrink-0 select-none [-webkit-user-drag:none]" />
        <span
          className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap truncate"
          style={{ color: 'var(--ink-primary)' }}
        >
          Value Prism
        </span>
      </Link>
    </div>
  );
}

export interface HeaderUtilitiesProps {
  readonly chrome: ShellChromeState;
}

/** Global header utilities: search pill, tier pill, locale and theme toggles. */
export function HeaderUtilities({ chrome }: HeaderUtilitiesProps) {
  const {
    theme,
    locale,
    onOpenSearch,
    searchTriggerRef,
    onCycleTier,
    searchLabel,
    tierLabel,
    tierActive,
    onToggleLocale,
    onToggleTheme,
  } = chrome;
  const boxStyle = {
    background: 'var(--bg-surface)',
    borderColor: 'var(--border-default)',
    color: 'var(--ink-secondary)',
  } as const;
  const tierTitle = 'Cycle demo session tier: Guest → Free (5/day) → Pro (50/day)';

  return (
    <div className="flex items-center gap-2.5">
      <button
        ref={searchTriggerRef}
        type="button"
        aria-haspopup="dialog"
        onClick={onOpenSearch}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm cursor-pointer whitespace-nowrap transition-colors"
        style={{
          background: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-default)',
          color: 'var(--ink-secondary)',
        }}
        aria-label="Open quick equity search"
      >
        <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline whitespace-nowrap">{searchLabel}</span>
        <kbd
          className="hidden sm:inline px-1.5 py-0.5 text-[11px] font-mono-num rounded border whitespace-nowrap"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-default)',
            color: 'var(--ink-muted)',
          }}
        >
          Ctrl K
        </kbd>
      </button>
      <button
        type="button"
        onClick={onCycleTier}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors hover:opacity-80"
        style={{ ...boxStyle, color: tierActive ? 'var(--accent-blue)' : 'var(--ink-secondary)' }}
        title={tierTitle}
      >
        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{tierLabel}</span>
      </button>
      <button
        type="button"
        onClick={onToggleLocale}
        aria-label="Toggle UI language between English and Korean"
        className="inline-flex items-center justify-center h-9 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
        style={boxStyle}
      >
        <span>{locale === 'en' ? 'EN' : 'KO'}</span>
      </button>
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
        className="inline-flex items-center justify-center w-9 h-9 rounded-lg border cursor-pointer transition-colors"
        style={boxStyle}
      >
        {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
      </button>
    </div>
  );
}

export interface TopNavProps {
  readonly chrome: ShellChromeState;
}

/**
 * Global main navigation: a top menu row directly under the header row,
 * sticky together with the global header on every route.
 */
export function TopNav({ chrome }: TopNavProps) {
  const activeStyle = { background: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' };

  return (
    <nav
      aria-label="Main navigation"
      className="border-t"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-11 flex items-center gap-1 overflow-x-auto">
        {chrome.navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={label}
            className={({ isActive }) =>
              `inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-sm whitespace-nowrap shrink-0 transition-colors hover:bg-[var(--bg-surface-hover)] ${isActive ? 'font-semibold' : 'font-medium'}`
            }
            style={({ isActive }) =>
              isActive ? activeStyle : { color: 'var(--ink-secondary)' }
            }
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export interface GlobalHeaderProps {
  readonly chrome: ShellChromeState;
  readonly title: string;
}

/**
 * Global navigation bar (Pulse form) pinned sticky to the top on every route:
 * brand lockup + utilities row, then the top menu row. The page title stays
 * screen-reader-only.
 */
export function GlobalHeader({ chrome, title }: GlobalHeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-sm"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
    >
      <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLockup theme={chrome.theme} />
          <h1 className="sr-only">{title}</h1>
        </div>
        <HeaderUtilities chrome={chrome} />
      </div>
      <TopNav chrome={chrome} />
    </header>
  );
}

export interface RibbonStripProps {
  readonly variant: 'inline' | 'inline-compact' | 'inline-xs';
  readonly xlOnly?: boolean;
}

/** Anchor-ETF ribbon strip directly under the global header (scrolls away). */
export function RibbonStrip({ variant, xlOnly = false }: RibbonStripProps) {
  return (
    <div
      className={`border-b ${xlOnly ? 'hidden xl:block' : ''}`}
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-12 flex items-center min-w-0">
        <AnchorRibbon variant={variant} />
      </div>
    </div>
  );
}

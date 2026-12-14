import type { RefObject } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Search, Sun, Moon, Languages, UserCheck, type LucideIcon } from 'lucide-react';
import type { ThemeMode } from '@/client/lib/theme';
import { AnchorRibbon } from './AnchorRibbon';

/**
 * Per-route header chrome from the Stitch screens: header heights/content and
 * ribbon placement differ per route, while the main navigation is unified as
 * a top menu row under each header.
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
    <div className="flex items-center gap-2 sm:gap-3 shrink-0 select-none [-webkit-user-drag:none]">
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
        className="flex items-center gap-2 sm:gap-3 shrink-0 select-none [-webkit-user-drag:none]"
      >
        <PrismMarkBlue className="block w-7 h-7 sm:w-8 sm:h-8 shrink-0 select-none [-webkit-user-drag:none]" />
        <span className="flex flex-col leading-tight whitespace-nowrap">
          <span
            className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap"
            style={{ color: 'var(--ink-primary)' }}
          >
            Value Prism
          </span>
          <span
            className="hidden sm:block text-[11px] font-medium whitespace-nowrap"
            style={{ color: 'var(--ink-muted)' }}
          >
            Developed Value Terminal
          </span>
        </span>
      </Link>
    </div>
  );
}

export type HeaderUtilitiesVariant = 'pulse' | 'screener' | 'lockup' | 'compact';

export interface HeaderUtilitiesProps {
  readonly variant: HeaderUtilitiesVariant;
  readonly chrome: ShellChromeState;
}

/** Search / tier / locale / theme utilities, sized per Stitch header variant. */
export function HeaderUtilities({ variant, chrome }: HeaderUtilitiesProps) {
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

  if (variant === 'pulse') {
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

  if (variant === 'screener') {
    return (
      <div className="flex items-center gap-2">
        <button
          ref={searchTriggerRef}
          type="button"
          aria-haspopup="dialog"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer whitespace-nowrap transition-colors"
          style={{
            background: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-default)',
            color: 'var(--ink-secondary)',
          }}
          aria-label="Open quick equity search"
        >
          <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden lg:inline whitespace-nowrap">{searchLabel}</span>
          <kbd
            className="hidden sm:inline px-1.5 py-0.5 text-[10px] font-mono-num rounded border whitespace-nowrap"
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
          className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
          style={{ color: tierActive ? 'var(--accent-blue)' : 'var(--ink-secondary)' }}
          title={tierTitle}
        >
          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{tierLabel}</span>
        </button>
        <button
          type="button"
          onClick={onToggleLocale}
          aria-label="Toggle UI language between English and Korean"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
          style={boxStyle}
        >
          <Languages className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{locale === 'en' ? 'EN' : 'KO'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border cursor-pointer transition-colors"
          style={boxStyle}
        >
          {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </button>
      </div>
    );
  }

  if (variant === 'lockup') {
    return (
      <div className="flex items-center gap-2">
        <button
          ref={searchTriggerRef}
          type="button"
          aria-haspopup="dialog"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-lg border text-sm cursor-pointer whitespace-nowrap transition-colors"
          style={{
            background: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-default)',
            color: 'var(--ink-secondary)',
          }}
          aria-label="Open quick equity search"
        >
          <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden lg:inline whitespace-nowrap">{searchLabel}</span>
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
          className="hidden sm:inline-flex items-center gap-1.5 px-2 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
          style={{ color: tierActive ? 'var(--accent-blue)' : 'var(--ink-secondary)' }}
          title={tierTitle}
        >
          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{tierLabel}</span>
        </button>
        <button
          type="button"
          onClick={onToggleLocale}
          aria-label="Toggle UI language between English and Korean"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
          style={boxStyle}
        >
          <Languages className="w-4 h-4" aria-hidden="true" />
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

  // compact (etf-detail / wire / sync headers)
  return (
    <div className="flex items-center gap-2">
      <button
        ref={searchTriggerRef}
        type="button"
        aria-haspopup="dialog"
        onClick={onOpenSearch}
        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs cursor-pointer whitespace-nowrap transition-colors"
        style={{
          background: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-default)',
          color: 'var(--ink-secondary)',
        }}
        aria-label="Open quick equity search"
      >
        <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden lg:inline whitespace-nowrap">{searchLabel}</span>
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
        className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
        style={{ color: tierActive ? 'var(--accent-blue)' : 'var(--ink-secondary)' }}
        title={tierTitle}
      >
        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{tierLabel}</span>
      </button>
      <button
        type="button"
        onClick={onToggleLocale}
        aria-label="Toggle UI language between English and Korean"
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors"
        style={boxStyle}
      >
        <Languages className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{locale === 'en' ? 'EN' : 'KO'}</span>
      </button>
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
        className="inline-flex items-center justify-center w-8 h-8 rounded-md border cursor-pointer transition-colors"
        style={boxStyle}
      >
        {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}

export type TopNavVariant = 'pulse' | 'charcoal' | 'etfs' | 'etf-detail' | 'wire' | 'sync';

export interface TopNavProps {
  readonly variant: TopNavVariant;
  readonly chrome: ShellChromeState;
}

/**
 * Main navigation as a top menu row directly under the header row (sticky
 * together with the header). Active styling follows each shell family:
 * Pulse = blue-soft, screener/compare/stocks = charcoal fills (etfs tone
 * #27272A, sync theme-dependent), etf-detail/wire = accent-charcoal.
 */
export function TopNav({ variant, chrome }: TopNavProps) {
  const { theme, navItems } = chrome;
  const activeStyle =
    variant === 'pulse'
      ? { background: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' }
      : variant === 'etfs'
        ? { background: '#27272A', color: '#FFFFFF' }
        : variant === 'etf-detail'
          ? { background: 'var(--accent-charcoal)', color: theme === 'dark' ? '#09090B' : '#FFFFFF' }
          : variant === 'wire'
            ? { background: 'var(--accent-charcoal)', color: '#FFFFFF' }
            : variant === 'sync'
              ? { background: theme === 'dark' ? '#27272A' : '#18181B', color: '#FFFFFF' }
              : { background: '#18181B', color: '#FFFFFF' };

  return (
    <nav
      aria-label="Main navigation"
      className="border-t"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-11 flex items-center gap-1 overflow-x-auto">
        {navItems.map(({ to, label, icon: Icon, end }) => (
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

export interface LockupHeaderProps {
  readonly chrome: ShellChromeState;
  readonly heightClass: string;
  readonly navVariant: TopNavVariant;
}

/** Lockup header (compare h-16 / stocks h-10 / etfs h-12) with dual-logo brand. */
export function LockupHeader({ chrome, heightClass, navVariant }: LockupHeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-sm"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
    >
      <div
        className={`max-w-[1560px] mx-auto px-4 sm:px-6 ${heightClass} flex items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-6">
          <BrandLockup theme={chrome.theme} />
        </div>
        <HeaderUtilities variant="lockup" chrome={chrome} />
      </div>
      <TopNav variant={navVariant} chrome={chrome} />
    </header>
  );
}

export interface WordmarkHeaderProps {
  readonly chrome: ShellChromeState;
  readonly pillText: string;
}

/** h-12 wordmark + route pill header (screener). */
export function WordmarkHeader({ chrome, pillText }: WordmarkHeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-sm"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
    >
      <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            draggable={false}
            aria-label="Value Prism Home"
            className="select-none [-webkit-user-drag:none]"
          >
            <span className="text-sm font-bold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
              Value Prism
            </span>
          </Link>
          <span
            className="text-xs font-mono-num px-2 py-0.5 rounded border"
            style={{
              background: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-muted)',
            }}
          >
            {pillText}
          </span>
        </div>
        <HeaderUtilities variant="screener" chrome={chrome} />
      </div>
      <TopNav variant="charcoal" chrome={chrome} />
    </header>
  );
}

export interface RibbonHeaderProps {
  readonly chrome: ShellChromeState;
}

/** h-12 header whose left side is the anchor-ETF ribbon (etf-detail). */
export function RibbonHeader({ chrome }: RibbonHeaderProps) {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-sm"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
    >
      <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
        <AnchorRibbon variant="inline" />
        <HeaderUtilities variant="compact" chrome={chrome} />
      </div>
      <TopNav variant="etf-detail" chrome={chrome} />
    </header>
  );
}

export interface WireHeaderProps {
  readonly chrome: ShellChromeState;
}

/** h-12 wordmark + /wire pill + inline ribbon at xl (wire). */
export function WireHeader({ chrome }: WireHeaderProps) {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-sm"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
    >
      <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/"
              draggable={false}
              aria-label="Value Prism Home"
              className="select-none [-webkit-user-drag:none]"
            >
              <span className="text-sm font-bold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                Value Prism
              </span>
            </Link>
            <span
              className="text-xs px-1.5 py-0.5 rounded font-mono-num font-semibold"
              style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-secondary)' }}
            >
              /wire
            </span>
          </div>
          <span
            aria-hidden="true"
            className="hidden lg:block h-4 w-px shrink-0"
            style={{ background: 'var(--border-default)' }}
          />
          <AnchorRibbon variant="inline-compact" />
        </div>
        <HeaderUtilities variant="compact" chrome={chrome} />
      </div>
      <TopNav variant="wire" chrome={chrome} />
    </header>
  );
}

export interface SyncHeaderProps {
  readonly chrome: ShellChromeState;
}

/** h-12 header: mobile wordmark, desktop wordmark + /sync, xs ribbon (sync). */
export function SyncHeader({ chrome }: SyncHeaderProps) {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-sm"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
    >
      <div className="max-w-[1560px] mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0 overflow-x-auto">
          <div className="flex items-center gap-2 shrink-0 md:hidden">
            <Link
              to="/"
              draggable={false}
              aria-label="Value Prism Home"
              className="flex items-center gap-2 select-none [-webkit-user-drag:none]"
            >
              <PrismMarkMono className="w-6 h-6 shrink-0" />
              <span className="text-sm font-bold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                Value Prism
              </span>
            </Link>
          </div>
          <div
            className="hidden md:flex items-center gap-2 shrink-0 pr-3 border-r"
            style={{ borderColor: 'var(--border-default)' }}
          >
            <Link
              to="/"
              draggable={false}
              aria-label="Value Prism Home"
              className="select-none [-webkit-user-drag:none]"
            >
              <span className="text-xs font-bold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                Value Prism
              </span>
            </Link>
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              /sync
            </span>
          </div>
          <AnchorRibbon variant="inline-xs" />
        </div>
        <HeaderUtilities variant="compact" chrome={chrome} />
      </div>
      <TopNav variant="sync" chrome={chrome} />
    </header>
  );
}

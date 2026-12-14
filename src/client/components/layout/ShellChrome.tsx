import type { RefObject } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Search, Sun, Moon, Languages, UserCheck, type LucideIcon } from 'lucide-react';
import type { ThemeMode } from '@/client/lib/theme';
import { AnchorRibbon } from './AnchorRibbon';

/**
 * Per-route shell chrome from the Stitch screens.
 * Each route keeps its own screen's shell exactly as designed: rail width and
 * positioning (sticky vs fixed), header height/content, ribbon placement and
 * mobile navigation differ per route instead of sharing one unified shell.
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

/** Faceted prism brand mark, monochrome zinc facets (icon rails). */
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

/** Yunyun hub mark <img> (theme-switched, as in the current rail chrome). */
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
        {/* Locale/theme live in the Pulse rail on md+; keep them reachable on mobile. */}
        <button
          type="button"
          onClick={onToggleLocale}
          aria-label="Toggle UI language between English and Korean"
          className="inline-flex md:hidden items-center justify-center h-9 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
          style={boxStyle}
        >
          <span>{locale === 'en' ? 'EN' : 'KO'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          className="inline-flex md:hidden items-center justify-center w-9 h-9 rounded-lg border cursor-pointer transition-colors"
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

export interface MobileStripProps {
  readonly chrome: ShellChromeState;
}

/** Text mobile nav strip inside the header (stocks/etfs shells keep it). */
export function MobileStrip({ chrome }: MobileStripProps) {
  return (
    <div
      className="flex md:hidden items-center justify-start sm:justify-around gap-1 overflow-x-auto border-t px-2 py-1.5"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      {chrome.navItems.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0"
          style={({ isActive }) => ({
            background: isActive ? 'var(--accent-blue-soft)' : 'none',
            color: isActive ? 'var(--accent-blue)' : 'var(--ink-secondary)',
          })}
        >
          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </div>
  );
}

export interface PulseRailProps {
  readonly chrome: ShellChromeState;
}

/** Pulse shell rail: w-16 sticky, labeled w-11 items, blue-soft active. */
export function PulseRail({ chrome }: PulseRailProps) {
  const { theme, locale, navItems, onToggleLocale, onToggleTheme } = chrome;
  const boxStyle = {
    background: 'var(--bg-surface)',
    borderColor: 'var(--border-default)',
    color: 'var(--ink-secondary)',
  } as const;
  return (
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
          <PrismMarkBlue className="block w-7 h-7 shrink-0" />
        </Link>
        <a
          href="https://yunyun.page"
          aria-label="윤윤 서비스 허브로 이동"
          title="윤윤 서비스 허브"
          draggable={false}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md opacity-[0.78] hover:opacity-100 transition-opacity"
        >
          <HubMark theme={theme} className="block w-6 h-6 rounded select-none [-webkit-user-drag:none]" />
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
              `flex flex-col items-center justify-center w-11 h-11 rounded-xl transition-colors hover:bg-[var(--bg-surface-hover)] ${isActive ? 'font-semibold' : 'font-medium'}`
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
          onClick={onToggleLocale}
          aria-label="Toggle UI language between English and Korean"
          title="Toggle UI language between English and Korean"
          className="inline-flex items-center justify-center w-10 h-9 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
          style={boxStyle}
        >
          <span>{locale === 'en' ? 'EN' : 'KO'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          className="inline-flex items-center justify-center w-10 h-9 rounded-lg border cursor-pointer transition-colors"
          style={boxStyle}
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
}

export type FixedRailVariant = 'screener' | 'compare' | 'stocks' | 'etfs';

export interface FixedRailProps {
  readonly variant: FixedRailVariant;
  readonly chrome: ShellChromeState;
}

/**
 * Fixed rails for the column layouts (screener/compare/stocks/etfs):
 * left rail on md+, fixed bottom bar below md. Active item is charcoal
 * (#18181B), except the etfs rail which sits on a charcoal background.
 */
export function FixedRail({ variant, chrome }: FixedRailProps) {
  const { navItems } = chrome;
  const dark = variant === 'etfs';
  const itemBase =
    variant === 'compare'
      ? 'inline-flex items-center justify-center w-10 h-10 rounded-lg transition-colors'
      : 'inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors';
  const activeStyle = dark
    ? { background: '#27272A', color: '#FFFFFF' }
    : { background: '#18181B', color: '#FFFFFF' };
  const inactiveColor = dark
    ? '#A1A1AA'
    : variant === 'screener'
      ? 'var(--ink-muted)'
      : 'var(--ink-secondary)';

  const renderItem = (to: string, label: string, Icon: LucideIcon, end: boolean) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      title={label}
      aria-label={label}
      className={`${itemBase} ${variant === 'screener' ? 'hover:opacity-80' : ''}`}
      style={({ isActive }) => (isActive ? activeStyle : { color: inactiveColor })}
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
    </NavLink>
  );

  const brand = (cls: string, svgCls: string) => (
    <Link to="/" title="Value Prism" aria-label="Value Prism Home" className={cls}>
      <PrismMarkMono className={svgCls} onDark={dark} />
    </Link>
  );

  if (dark) {
    return (
      <>
        <aside
          aria-label="Primary icon rail"
          className="hidden md:flex fixed top-0 left-0 bottom-0 w-14 z-50 flex-col items-center justify-between py-3"
          style={{ background: '#18181B', borderRight: '1px solid #27272A', color: '#A1A1AA' }}
        >
          <div className="flex flex-col items-center gap-3">
            {brand('flex items-center justify-center w-9 h-9 rounded-lg', 'w-6 h-6')}
            <div style={{ width: '1.5rem', height: '1px', background: '#27272A' }} />
            <nav aria-label="Rail navigation" className="flex flex-col items-center gap-1.5">
              {navItems.map((i) => renderItem(i.to, i.label, i.icon, i.end))}
            </nav>
          </div>
        </aside>
        <aside
          aria-label="Primary icon rail"
          className="md:hidden fixed bottom-0 left-0 right-0 h-14 z-50 flex items-center px-2"
          style={{ background: '#18181B', borderTop: '1px solid #27272A', color: '#A1A1AA' }}
        >
          <div className="flex items-center justify-around w-full gap-1">
            {brand('flex items-center justify-center w-9 h-9 rounded-lg shrink-0', 'w-6 h-6')}
            <nav aria-label="Rail navigation" className="flex items-center justify-around flex-1 gap-1">
              {navItems.map((i) => renderItem(i.to, i.label, i.icon, i.end))}
            </nav>
          </div>
        </aside>
      </>
    );
  }

  const widthCls = variant === 'compare' ? 'w-16' : 'w-14';
  const brandSvg = variant === 'compare' ? 'w-7 h-7' : 'w-6 h-6';
  const brandCls =
    variant === 'compare'
      ? 'flex items-center justify-center w-10 h-10 rounded-lg'
      : 'flex items-center justify-center w-9 h-9 rounded-lg hover:opacity-85';

  return (
    <>
      <aside
        aria-label="Command Center Navigation"
        className={`hidden md:flex flex-col items-center border-r z-50 fixed left-0 top-0 bottom-0 ${widthCls} ${variant === 'compare' ? 'py-4 gap-6' : 'py-3 justify-between'}`}
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
      >
        {variant === 'compare' ? (
          <>
            {brand(brandCls, brandSvg)}
            <nav aria-label="Main navigation" className="flex flex-col items-center gap-2 flex-1">
              {navItems.map((i) => renderItem(i.to, i.label, i.icon, i.end))}
            </nav>
          </>
        ) : variant === 'screener' ? (
          <div className="flex flex-col items-center gap-3">
            {brand(brandCls, brandSvg)}
            <div className="w-6 border-t" style={{ borderColor: 'var(--border-subtle)' }} />
            <nav aria-label="Main navigation" className="flex flex-col items-center gap-1.5">
              {navItems.map((i) => renderItem(i.to, i.label, i.icon, i.end))}
            </nav>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            {brand(brandCls, brandSvg)}
            <nav aria-label="Rail navigation" className="flex flex-col items-center gap-2 pt-2">
              {navItems.map((i) => renderItem(i.to, i.label, i.icon, i.end))}
            </nav>
          </div>
        )}
      </aside>

      <aside
        aria-label="Command Center Navigation"
        className="md:hidden fixed left-0 right-0 bottom-0 h-14 z-50 flex items-center border-t"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
      >
        {variant === 'screener' ? (
          <div className="flex items-center justify-between w-full px-3 gap-2">
            {brand('flex items-center justify-center w-9 h-9 rounded-lg hover:opacity-85 shrink-0', 'w-6 h-6')}
            <nav aria-label="Main navigation" className="flex items-center justify-between flex-1 gap-1">
              {navItems.map((i) => renderItem(i.to, i.label, i.icon, i.end))}
            </nav>
          </div>
        ) : variant === 'compare' ? (
          <div className="flex items-center w-full px-3">
            <nav aria-label="Main navigation" className="flex items-center gap-2 flex-1 w-full justify-around">
              {navItems.map((i) => renderItem(i.to, i.label, i.icon, i.end))}
            </nav>
          </div>
        ) : (
          <nav aria-label="Rail navigation" className="flex items-center justify-between w-full px-4">
            {navItems.map((i) => renderItem(i.to, i.label, i.icon, i.end))}
          </nav>
        )}
      </aside>
    </>
  );
}

export type StickyRailVariant = 'etf-detail' | 'wire' | 'sync';

export interface StickyRailProps {
  readonly variant: StickyRailVariant;
  readonly chrome: ShellChromeState;
}

/** Sticky slim rails (etf-detail/wire w-14, sync w-16) with charcoal active. */
export function StickyRail({ variant, chrome }: StickyRailProps) {
  const { theme, navItems } = chrome;
  const isSync = variant === 'sync';
  const activeStyle =
    variant === 'sync'
      ? theme === 'dark'
        ? { background: '#27272A', color: '#FFFFFF' }
        : { background: '#18181B', color: '#FFFFFF' }
      : variant === 'etf-detail' && theme === 'dark'
        ? { background: 'var(--accent-charcoal)', color: '#09090B' }
        : { background: 'var(--accent-charcoal)', color: '#FFFFFF' };

  return (
    <aside
      aria-label="Primary navigation"
      className={`hidden md:flex flex-col items-center shrink-0 border-r sticky top-0 h-screen py-3 justify-between z-40 ${isSync ? 'w-16' : 'w-14'}`}
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
    >
      <div className={`flex flex-col items-center w-full ${isSync ? 'gap-4' : 'gap-3'}`}>
        <Link
          to="/"
          aria-label="Value Prism Home"
          title="Value Prism — Developed Value Terminal"
          className={
            isSync
              ? 'flex items-center justify-center w-10 h-10 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors'
              : 'flex items-center justify-center w-9 h-9 rounded-lg hover:opacity-85 transition-opacity'
          }
        >
          <PrismMarkMono className={isSync ? 'w-7 h-7 shrink-0' : 'w-6 h-6'} />
        </Link>
        <div
          className={isSync ? 'w-8 h-px' : 'w-6 h-px'}
          style={{ background: 'var(--border-default)' }}
        />
        <nav aria-label="Main navigation" className="flex flex-col items-center gap-1.5 w-full px-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              aria-label={label}
              className={`flex items-center justify-center w-10 h-10 rounded-lg transition-colors hover:bg-[var(--bg-surface-hover)] ${isSync ? 'group relative' : ''}`}
              style={({ isActive }) => (isActive ? activeStyle : { color: 'var(--ink-muted)' })}
            >
              <Icon className={isSync ? 'w-5 h-5' : 'w-4 h-4'} aria-hidden="true" />
            </NavLink>
          ))}
          {variant === 'etf-detail' && (
            <a
              href="https://yunyun.page"
              aria-label="윤윤 서비스 허브로 이동"
              title="윤윤 서비스 허브"
              draggable={false}
              className="inline-flex items-center justify-center w-8 h-8 opacity-75 hover:opacity-100 transition-opacity"
            >
              <HubMark theme={theme} className="block w-6 h-6 select-none [-webkit-user-drag:none]" />
            </a>
          )}
        </nav>
      </div>
      {variant !== 'etf-detail' && (
        <div className="flex flex-col items-center gap-2">
          <a
            href="https://yunyun.page"
            aria-label="윤윤 서비스 허브로 이동"
            title="윤윤 서비스 허브"
            draggable={false}
            className={
              isSync
                ? 'inline-flex items-center justify-center w-9 h-9 rounded-lg opacity-75 hover:opacity-100 transition-opacity'
                : 'inline-flex items-center justify-center w-8 h-8 rounded-md opacity-75 hover:opacity-100 transition-opacity'
            }
          >
            <HubMark theme={theme} className="block w-6 h-6 select-none [-webkit-user-drag:none]" />
          </a>
        </div>
      )}
    </aside>
  );
}

export type BottomNavVariant = 'pulse' | 'etf-detail' | 'sync' | 'wire';

export interface BottomNavProps {
  readonly variant: BottomNavVariant;
  readonly chrome: ShellChromeState;
}

/** Fixed mobile bottom navigation (labeled for pulse/etf-detail/sync, icon-only for wire). */
export function BottomNav({ variant, chrome }: BottomNavProps) {
  const { theme, navItems } = chrome;

  if (variant === 'wire') {
    return (
      <nav
        aria-label="Main navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t h-14 px-2"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
      >
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={label}
            aria-label={label}
            className="flex items-center justify-center w-10 h-10 rounded-lg transition-colors hover:bg-[var(--bg-surface-hover)]"
            style={({ isActive }) =>
              isActive
                ? { background: 'var(--accent-charcoal)', color: '#FFFFFF' }
                : { color: 'var(--ink-muted)' }
            }
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
          </NavLink>
        ))}
      </nav>
    );
  }

  const activeStyle =
    variant === 'pulse'
      ? { background: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' }
      : variant === 'sync'
        ? theme === 'dark'
          ? { background: '#27272A', color: '#F4F4F5' }
          : { background: '#18181B', color: '#FFFFFF' }
        : theme === 'dark'
          ? { background: 'var(--accent-charcoal)', color: '#09090B' }
          : { background: 'var(--accent-charcoal)', color: '#FFFFFF' };
  const inactiveColor = variant === 'pulse' ? 'var(--ink-secondary)' : 'var(--ink-muted)';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t py-1.5 px-2"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
    >
      {navItems.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 ${variant === 'pulse' ? 'rounded-lg' : 'rounded-md'}`}
          style={({ isActive }) => (isActive ? activeStyle : { color: inactiveColor })}
        >
          {({ isActive }) => (
            <>
              <Icon className={variant === 'pulse' ? 'w-5 h-5' : 'w-4 h-4'} aria-hidden="true" />
              <span
                className={`text-[10px] leading-none ${variant === 'pulse' ? 'mt-0.5' : ''} ${isActive ? 'font-semibold' : 'font-medium'}`}
              >
                {label}
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export interface LockupHeaderProps {
  readonly chrome: ShellChromeState;
  readonly heightClass: string;
  readonly showStrip: boolean;
}

/** Lockup header (compare h-16 / stocks h-10 / etfs h-12) with dual-logo brand. */
export function LockupHeader({ chrome, heightClass, showStrip }: LockupHeaderProps) {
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
      {showStrip && <MobileStrip chrome={chrome} />}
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
    </header>
  );
}

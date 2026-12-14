---
name: Value Prism
colors:
  surface: '#ffffff'
  surface-dim: '#e2e8f0'
  surface-bright: '#ffffff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f1f5f9'
  surface-container: '#f1f5f9'
  surface-container-high: '#e2e8f0'
  surface-container-highest: '#cbd5e1'
  on-surface: '#0f172a'
  on-surface-variant: '#475569'
  inverse-surface: '#0b111a'
  inverse-on-surface: '#f1f5f9'
  outline: '#cbd5e1'
  outline-variant: '#e2e8f0'
  surface-tint: '#1d4ed8'
  primary: '#1d4ed8'
  on-primary: '#ffffff'
  primary-container: '#eff6ff'
  on-primary-container: '#1e3a8a'
  inverse-primary: '#60a5fa'
  secondary: '#334155'
  on-secondary: '#ffffff'
  secondary-container: '#f1f5f9'
  on-secondary-container: '#334155'
  tertiary: '#4338ca'
  on-tertiary: '#ffffff'
  tertiary-container: '#eef2ff'
  on-tertiary-container: '#4338ca'
  error: '#b91c1c'
  on-error: '#ffffff'
  error-container: '#fee2e2'
  on-error-container: '#991b1b'
  background: '#f8fafc'
  on-background: '#0f172a'
  surface-variant: '#e2e8f0'
  positive: '#15803d'
  positive-container: '#dcfce7'
  positive-on-container: '#166534'
  warning: '#b45309'
  warning-container: '#fef3c7'
  warning-on-container: '#92400e'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '700'
    lineHeight: 24px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 24px
    letterSpacing: '0'
  body-base:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: '0'
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: '0'
  body-bold:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: '0'
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.05em
  stat-mono:
    fontFamily: 'JetBrains Mono'
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 18px
    letterSpacing: '0'
  ticker-mono:
    fontFamily: 'JetBrains Mono'
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
    letterSpacing: '0'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 16px
  margin-mobile: 16px
  margin-desktop: 24px
---

# Design System: Value Prism
**Project ID:** 7216192704299864876

## 1. Visual Theme & Atmosphere

Value Prism is a light-first institutional editorial terminal for long research sessions: a cool
slate-paper canvas (`#F8FAFC`) with white surfaces, hairline slate borders, and near-black navy ink
(`#0F172A`, ~17:1 contrast) built for scanning dense multi-market tables without eye strain. The mood
is a printed financial broadsheet crossed with an instrument panel — quiet, factual, tabular, with
color spent only where it carries meaning: prism blue for navigation and links, indigo reserved
exclusively for AI-generated content, green/red strictly for signed market movement.

Density is deliberately high but disciplined, never cramped: a 64px left icon rail carries primary
navigation beside a compact 56px sticky utility header, the content column caps at 1560px, and
cards use a flat 1px shadow so hundreds of numbers can sit side by side without visual noise. A one-click dark terminal variant keeps
the same structure on deep navy (`#0B111A` canvas, `#131C2B` surface) with lightened blue/indigo
accents. The brand mark is a faceted prism diamond in deep navy to bright blue, signalling the core
metaphor: one undervalued name refracted into four value spectra.

## 2. Color Palette & Roles

### Primary Foundation
- **Slate Paper Canvas** — `#F8FAFC` — app background, the quiet field everything sits on.
- **Terminal White** — `#FFFFFF` — cards, header, footer, table surfaces.
- **Mist Subtle** — `#F1F5F9` — inset panels, skeleton loaders, chip wells, subtle row fills.
- **Hover Slate** — `#E2E8F0` — hover fills and the subtle border step.
- **Hairline Border** — `#CBD5E1` — default 1px card/header borders; `#E2E8F0` is the lighter subtle divider.
- **Dark Terminal Canvas / Surface** (dark variant) — `#0B111A` / `#131C2B`, hover `#1A2639`, borders `#2D3D55` / `#1E293B`.

### Accent & Interactive
- **Prism Blue** — `#1D4ED8` — primary interactive color: active nav, links, focus rings, positives-in-context, ticker symbols.
- **Prism Blue Soft** — `#EFF6FF` fill with `#BFDBFE` border — active-nav pill, selected states, "thesis intact" tint.
- **Deep Prism Navy** — `#1E3A8A` — brand-mark core facet, primary-container foreground.
- **AI Indigo** — `#4338CA` — reserved strictly for AI-generated research (briefings, value-trap diagnosis, provenance badges).
- **AI Indigo Soft** — `#EEF2FF` fill / `#C7D2FE` border — AI provenance pill and AI card headers. Never used for plain market data.

### Typography & Text Hierarchy
- **Ink Primary** — `#0F172A` — headings, prices, ticker symbols.
- **Ink Secondary** — `#334155` — body copy, inactive nav, table body.
- **Ink Muted** — `#475569` — captions, timestamps, ribbon labels, footnotes, meta lines.
- Dark variant inks: `#F1F5F9` / `#CBD5E1` / `#94A3B8`; accents lighten to `#60A5FA` (blue) and `#818CF8` (indigo).

### Functional States
- **Positive Green** — `#15803D` text on `#DCFCE7` soft fill (`#166534` ink) — gains, strengthening thesis.
- **Negative Red** — `#B91C1C` text on `#FEE2E2` soft fill (`#991B1B` ink) — losses, value-trap risk.
- **Warning Amber** — `#B45309` text on `#FEF3C7` soft fill (`#92400E` ink) — watch/caution thesis, stale/delayed badges.
- Color is never the only signal: gain/loss always carries a sign, and thesis pills always carry a text label.

## 3. Typography Rules

### Hierarchy & Weights
- **Inter** is the sole UI voice (400 body, 500 medium labels, 600 semibold, 700 bold headings) at a 15px base / 1.6 line-height — slightly larger than a typical dashboard so long analytical prose stays readable.
- **JetBrains Mono** (`font-mono-num`, tabular-nums) for every number: prices, percentages, P/E, F-Score, UTC timestamps, FX rates. Tickers are mono-bold; prices mono-regular; deltas mono-semibold colored by sign.
- Page titles 24px bold tight-tracked; card titles 16px bold; section eyebrows 12px bold uppercase tracking-wide in accent color (blue, or indigo for AI sections); labels/captions 11-12px; table text 13-14px.
- Korean (KO) locale uses the same Inter stack with identical sizes — never introduce a separate Korean display face.

### Spacing Principles
- Line-height is generous for prose (1.55-1.65) and tight for numbers (1.25-1.4) so tables stay compact while briefings breathe.
- Uppercase eyebrows always pair with a small bottom margin and accent ink; timestamps sit in 11px mono muted ink directly under or beside their headline.

## 4. Component Stylings

### Buttons
- 8px radius (`rounded-lg`), 1px slate border on white/subtle fills for utility buttons (language, theme, search); primary actions use Prism Blue or Ink fills with white text.
- Rail nav items are 44px rounded-xl icon+label buttons: inactive transparent with secondary ink (surface-hover on hover), active fills Prism Blue Soft with blue semibold label — no underline, no elevation.
- Header utilities are compact (px-3 py-1.5 search pill with a bordered `Ctrl K` kbd chip, bordered tier pill; locale/theme are 40×36px bordered buttons at the rail foot, repeated icon-only in the mobile header). All interactive elements get a 2px Prism Blue `:focus-visible` outline at 2px offset.
- Transitions are color/opacity only (~150ms); no scale, bounce, or shadow play. `prefers-reduced-motion` collapses motion to near-zero.

### Cards & Data Containers
- The universal card: white surface, 1px `#CBD5E1` border, 12px radius (`rounded-xl`), padding 16-20px, and a single whisper shadow `0 1px 2px rgba(15,23,42,0.05)`. No gradients, no glass, no colored top bars.
- Cards group into 12-column grids (e.g. briefing 4 + movers 8, catalyst wire 8 + filings 4) with 16-24px gutters; nested items step down to 8px radius with 14px padding.
- Tables are borderless-row style: hairline row dividers in subtle slate, mono numerals right-aligned, sticky minimal headers in 11px uppercase muted ink.

### Navigation
- Command-center chrome: (1) 64px left icon rail (`hidden md:flex`, sticky full-height, `border-r`): prism mark + hub icon at top, six 44px nav items (Lucide icon over a 9px label) in the middle, `EN`/`KO` and theme buttons at the bottom; (2) compact 56px sticky blurred header in the right column — on `/` an 18px bold page h1 + muted "Value Prism · Developed Value Terminal" subline, on other routes the bold wordmark + mono route pill (e.g. `/wire`), with search, tier, and mobile-only locale/theme controls at right; (3) text-only mobile nav strip below 768px with horizontal scroll. There is no ticker ribbon; anchor-ETF breadth lives in the Pulse KPI strip.
- Active nav = Prism Blue Soft rounded-xl fill + blue semibold 9px label + 20px Lucide icon (inactive items use secondary ink and a surface-hover fill). Brand lockup: 32px prism mark in the rail (28px in the mobile header).
- A slim compliance footer closes every page (mt-6, py-4): service/allowlist line, TradingView attribution, and the mandatory publisher's-exclusion disclaimer in 12px muted ink — this footer is part of the design system, not optional chrome.

### Inputs & Forms
- Search/filter inputs: white or subtle fill, 1px default border, 8px radius, 14px text; focus ring is the global 2px blue outline.
- Quick search opens as a centered modal (Ctrl/Cmd+K) over a dimmed canvas — the only modal pattern in the system.
- Filter bars use compact labeled controls (checkboxes/selects in slate) with mono readouts; the screener's compare tray appears as a bottom bar only when selections exist.

### Domain-Specific Components
- **Thesis pills** — fully rounded, soft-fill + dark-ink pairs: Strengthening (green), Intact (blue), Watch/Caution (amber), Value Trap Risk (red), 12px semibold, always text-labeled.
- **AI provenance badge** — rounded-full indigo pill (`Sparkles` icon + "AI-Generated" + mono model id) with a bordered white popover (EU AI Act Art. 50) showing model, UTC generation time, source links and the disclaimer. Indigo appears nowhere else.
- **Session clocks / FX strip** — single-row white cards with 11px mono city-pair rates and local times; market-delay badges in amber soft fill.
- **Charts** — TradingView Lightweight Charts v5 candlesticks/volume with the attribution logo retained; screener treemaps and factor radars use muted blue→slate sequential fills, never rainbow palettes.

## 5. Layout Principles

### Grid & Structure
- Max content width 1560px, centered, with 16px mobile / 24px (`sm:px-6`) desktop gutters; main column padding 20px vertical (`py-5`).
- Desktop-first 12-column card grids collapsing at 1280px (xl), 1024px (lg), 768px (md) to stacked full-width cards; tables scroll horizontally inside their card on small screens rather than reflowing.
- Page vertical rhythm: header blocks (eyebrow + 24px title + muted subtitle) then 16-24px between card rows.

### Whitespace Strategy
- Strict 4px base unit (4/8/12/16/20/24/32). Card padding 16-20px, card gaps 16px, section gaps 24px — compact instrument-panel spacing, never marketing-page air.
- Whitespace is functional: it separates the ribbon, header, content and footer tiers; inside a card, hairlines and type scale do the separating.

### Alignment & Visual Balance
- Left-aligned everything except numeric table columns (right-aligned mono) and the centered modal. Prices and deltas form clean vertical mono columns — the visual signature of the product.
- Visual weight is intentionally flat: emphasis comes from ink darkness and accent color of labels, not size inflation or shadows.

### Responsive Behavior & Touch
- Breakpoints: 640px (sm, gutters/brand step-up), 768px (md, nav switches to bottom strip), 1024px (lg, multi-column grids), 1280px (xl, widest card splits).
- Below 640px the brand subline and search label hide; all touch targets stay ≥32px height with horizontal scroll instead of truncation for ribbons/nav/table overflow.

## 6. Design System Notes for Stitch Generation

### Language to Use
Light institutional editorial finance terminal; slate-paper canvas, white hairline cards, prism-blue interactive accent, indigo reserved for AI content, JetBrains Mono tabular numerals, dense-but-calm instrument-panel density, printed-broadsheet restraint. Dark variant: deep-navy terminal with the same structure.

### Color References
Slate Paper `#F8FAFC` canvas; Terminal White `#FFFFFF` surfaces; Mist `#F1F5F9`; Hairline `#CBD5E1`; Ink `#0F172A` / Secondary `#334155` / Muted `#475569`; Prism Blue `#1D4ED8` (soft `#EFF6FF`/`#BFDBFE`); AI Indigo `#4338CA` (soft `#EEF2FF`/`#C7D2FE`); Positive `#15803D`/`#DCFCE7`; Negative `#B91C1C`/`#FEE2E2`; Warning `#B45309`/`#FEF3C7`. Dark: canvas `#0B111A`, surface `#131C2B`, blue `#60A5FA`, indigo `#818CF8`.

### Component Prompts
- "Sticky terminal header: 40px ETF ticker ribbon in mono slate above a 64px white header with prism-diamond logo, icon nav pills (active = pale blue fill), Ctrl-K search pill, EN/KO and theme buttons; 12px radius white cards with hairline borders below."
- "Daily briefing card: indigo uppercase eyebrow, bold title, muted mono 'Gemini Brief · date' line with an indigo 'AI-Generated' pill, 14px summary, checkmark takeaways, hairline-divided session handoff notes."
- "Value screener table: uppercase 11px muted column headers, mono right-aligned prices and percentages (green/red with signs), blue ticker links, rounded-full thesis pills in green/blue/amber/red soft fills."

### Incremental Iteration
Generate new screens into this system rather than re-deriving it: reuse the card recipe (white, 1px `#CBD5E1`, 12px radius, 16-20px padding, whisper shadow), the mono-numeral rule, and the indigo-only-for-AI rule. Keep the compliance footer and AI provenance badge on every screen that shows AI output; never add personalized advice language, gradients, or stock-photography hero imagery — this terminal has no hero.

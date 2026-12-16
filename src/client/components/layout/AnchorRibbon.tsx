import { Link } from 'react-router-dom';
import { useApiResource } from '@/client/lib/useApiResource';
import { useI18n } from '@/client/lib/i18n';
import { formatPct } from '@/shared/currency';
import type { AnchorEtf } from '@/shared/types';

export type AnchorRibbonVariant = 'standalone' | 'inline' | 'inline-compact' | 'inline-xs';

export interface AnchorRibbonProps {
  readonly variant: AnchorRibbonVariant;
}

type RibbonEtf = Pick<AnchorEtf, 'ticker' | 'priceUsd' | 'dayChangePct' | 'weightedPe'>;

/**
 * 7-anchor ETF ticker ribbon from the Stitch screens: a standalone 40px strip
 * above the header (screener/compare/stocks/etfs shells), or inline inside the
 * compact headers (etf-detail shows P/E only at xl, wire omits P/E entirely,
 * sync uses the xs label/P-E sizes). Data comes from /api/anchor-etfs.
 */
export function AnchorRibbon({ variant }: AnchorRibbonProps) {
  const { t } = useI18n();
  const { data } = useApiResource<{ etfs?: RibbonEtf[] }>('/api/anchor-etfs');
  const etfs = data?.etfs ?? [];

  const label =
    variant === 'inline-xs' ? (
      <span
        className="font-semibold uppercase tracking-wider shrink-0 text-[10px]"
        style={{ color: 'var(--ink-muted)' }}
      >
        {t('shell.anchorRibbon')}
      </span>
    ) : variant === 'standalone' ? (
      <span
        className="font-semibold uppercase tracking-wider shrink-0"
        style={{ color: 'var(--ink-muted)' }}
      >
        {t('shell.anchorRibbon')}
      </span>
    ) : (
      <span
        className="font-semibold uppercase tracking-wider shrink-0 text-[11px]"
        style={{ color: 'var(--ink-muted)' }}
      >
        {t('shell.anchorRibbon')}
      </span>
    );

  const items = etfs.map((etf) => {
    const pos = etf.dayChangePct >= 0;
    const pe =
      variant === 'inline-compact' ? null : (
        <span
          className={
            variant === 'inline-xs'
              ? 'font-mono-num text-[10px] hidden min-[1360px]:inline'
              : 'font-mono-num text-[11px] hidden min-[1360px]:inline'
          }
          style={{ color: 'var(--ink-muted)' }}
        >
          {etf.weightedPe.toFixed(1)}x
        </span>
      );
    return (
      <Link
        key={etf.ticker}
        to={`/etfs/${etf.ticker}`}
        className={
          variant === 'standalone'
            ? 'inline-flex items-center gap-1.5 shrink-0 hover:opacity-80 transition-opacity'
            : variant === 'inline-compact'
              ? 'inline-flex items-center gap-1.5 shrink-0 hover:opacity-75 transition-opacity'
              : 'inline-flex items-center gap-1.5 shrink-0 hover:opacity-80 transition-opacity'
        }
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
        {pe}
      </Link>
    );
  });

  if (variant === 'standalone') {
    return (
      <div
        className="border-b overflow-x-auto overflow-y-hidden scrollbar-none"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="max-w-[1560px] mx-auto px-3 sm:px-6 h-10 flex items-center gap-3 xl:gap-3.5 2xl:gap-5 whitespace-nowrap text-xs">
          {label}
          {items}
        </div>
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div className="flex items-center gap-3 xl:gap-3.5 overflow-x-auto overflow-y-hidden scrollbar-none whitespace-nowrap text-xs min-w-0">
        {label}
        {items}
      </div>
    );
  }

  if (variant === 'inline-compact') {
    return (
      <div className="hidden xl:flex items-center gap-3.5 overflow-x-auto overflow-y-hidden scrollbar-none whitespace-nowrap text-xs">
        {label}
        {items}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 xl:gap-3.5 whitespace-nowrap text-xs min-w-0 overflow-x-auto overflow-y-hidden scrollbar-none">
      {label}
      {items}
    </div>
  );
}

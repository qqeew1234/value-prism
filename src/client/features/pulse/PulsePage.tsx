import { ErrorState, PageSkeleton } from '@/client/components/AsyncState';
import { ValueTreemap } from '@/client/components/charts/ValueTreemap';
import { useI18n } from '@/client/lib/i18n';
import { usePulse } from './usePulse';
import { BriefingCard } from './components/BriefingCard';
import { CatalystWire } from './components/CatalystWire';
import { FxStrip } from './components/FxStrip';
import { KpiStatStrip } from './components/KpiStatStrip';
import { MoversGrid } from './components/MoversGrid';
import { RecentFilings } from './components/RecentFilings';
import { SessionClocks } from './components/SessionClocks';

/**
 * Pulse (home) feature composition root. Data/derived lists live in usePulse;
 * ValueTreemap stays a shared chart component (also used with pulse data only
 * via this page, but kept in components/charts with the other chart primitives).
 */
export function PulsePage() {
  const { t } = useI18n();
  const {
    data,
    error,
    refetch,
    catalystFilter,
    setCatalystFilter,
    filteredWire,
    topGainers,
    topDecliners,
    topYielders,
    deepQuality,
  } = usePulse();

  return (
    <>
      <h1 className="sr-only">{t('shell.pulseTitle')}</h1>
      {!data ? (
        error ? (
          <ErrorState message={error.message} onRetry={refetch} />
        ) : (
          <PageSkeleton />
        )
      ) : (
        <div className="space-y-5">
          {/* Integrated Exchange Sessions & ECB FX Reference Rates Strips */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <SessionClocks sessions={data.exchangeSessions} />
            {data.fx && <FxStrip fx={data.fx} />}
          </div>

          {/* KPI Stat Strip: anchor-ETF breadth + 1D leaders + top yielder */}
          <KpiStatStrip topGainer={topGainers[0]} topDecliner={topDecliners[0]} topYielder={topYielders[0]} />

          {/* Main Grid: Treemap (left) + Daily Gemini 4 Rotation Brief (right) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8">
              <ValueTreemap securities={data.treemapSecurities} />
            </div>

            <BriefingCard briefing={data.briefing} />
          </div>

          {/* Market Movers & Value Leaders */}
          <MoversGrid
            topGainers={topGainers}
            topDecliners={topDecliners}
            topYielders={topYielders}
            deepQuality={deepQuality}
          />

          {/* Bottom Row: High-Signal Catalyst Wire + Primary Filings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <CatalystWire
              filteredWire={filteredWire}
              catalystFilter={catalystFilter}
              onCatalystFilterChange={setCatalystFilter}
            />
            <RecentFilings filings={data.recentFilings} />
          </div>
        </div>
      )}
    </>
  );
}

import { useEffect, useRef } from 'react';
import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  HistogramSeries,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useTheme } from '@/client/lib/theme';
import type { ChartEventMarker, DailyBar } from '@/shared/types';

interface ValuePrismChartProps {
  bars: DailyBar[];
  markers: ChartEventMarker[];
  currency: string;
  range: '1M' | '3M' | '6M' | '1Y';
  onRangeChange: (range: '1M' | '3M' | '6M' | '1Y') => void;
}

const RANGES: Array<'1M' | '3M' | '6M' | '1Y'> = ['1M', '3M', '6M', '1Y'];

/**
 * TradingView Lightweight Charts v5 implementation:
 * - Explicit ESM v5 series imports (CandlestickSeries, HistogramSeries, createSeriesMarkers)
 * - Strictly UTC seconds timestamps
 * - Apache 2.0 NOTICE compliance via layout: { attributionLogo: true }
 */
export function ValuePrismChart({
  bars,
  markers,
  currency,
  range,
  onRangeChange,
}: ValuePrismChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || bars.length === 0) return;

    const isDark = theme === 'dark';
    const chart = createChart(el, {
      width: el.clientWidth,
      height: 360,
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#131C2B' : '#FFFFFF' },
        textColor: isDark ? '#CBD5E1' : '#334155',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 12,
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: isDark ? '#1E293B' : '#F1F5F9' },
        horzLines: { color: isDark ? '#1E293B' : '#F1F5F9' },
      },
      rightPriceScale: {
        borderColor: isDark ? '#2D3D55' : '#CBD5E1',
      },
      timeScale: {
        borderColor: isDark ? '#2D3D55' : '#CBD5E1',
        timeVisible: false,
      },
      crosshair: {
        vertLine: { color: isDark ? '#60A5FA' : '#1D4ED8', width: 1, style: 2 },
        horzLine: { color: isDark ? '#60A5FA' : '#1D4ED8', width: 1, style: 2 },
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: isDark ? '#22C55E' : '#15803D',
      downColor: isDark ? '#EF4444' : '#B91C1C',
      borderVisible: false,
      wickUpColor: isDark ? '#22C55E' : '#15803D',
      wickDownColor: isDark ? '#EF4444' : '#B91C1C',
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });

    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    const sortedBars = [...bars].sort((a, b) => a.timestampSec - b.timestampSec);

    candleSeries.setData(
      sortedBars.map((b) => ({
        time: b.timestampSec as UTCTimestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      })),
    );

    volumeSeries.setData(
      sortedBars.map((b) => ({
        time: b.timestampSec as UTCTimestamp,
        value: b.volume,
        color:
          b.close >= b.open
            ? isDark
              ? 'rgba(34, 197, 94, 0.25)'
              : 'rgba(21, 128, 61, 0.2)'
            : isDark
              ? 'rgba(239, 68, 68, 0.25)'
              : 'rgba(185, 28, 28, 0.2)',
      })),
    );

    if (markers.length > 0) {
      const v5Markers: SeriesMarker<Time>[] = markers.map((m) => ({
        time: m.time as UTCTimestamp,
        position: m.position,
        color: m.color,
        shape: m.shape,
        text: m.text,
      }));
      createSeriesMarkers(candleSeries, v5Markers);
    }

    chart.timeScale().fitContent();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: entry.contentRect.width });
        }
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [bars, markers, theme]);

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-default)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div
        className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
          <span>Price & Volume ({currency})</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: '#1D4ED8' }} />
            Filings
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: '#4338CA' }} />
            Buybacks / Catalysts
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm" style={{ background: '#15803D' }} />
            ETF Rebalancing
          </span>
        </div>

        <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface-subtle)' }}>
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRangeChange(r)}
              className="px-2.5 py-1 rounded-md text-xs font-mono-num font-semibold cursor-pointer transition-colors"
              style={{
                background: range === r ? 'var(--bg-surface)' : 'transparent',
                color: range === r ? 'var(--accent-blue)' : 'var(--ink-muted)',
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div ref={containerRef} className="w-full" style={{ minHeight: 360 }} />
    </div>
  );
}

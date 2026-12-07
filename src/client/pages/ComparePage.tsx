import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Copy, Check, Plus, Search, X, XCircle } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { cachedFetchJson, peekCachedJson } from '@/client/lib/apiCache';
import { CompareReturnChart, COMPARE_SERIES_COLORS } from '@/client/components/charts/CompareReturnChart';
import { formatCurrencyValue, formatMultiple, formatPct } from '@/shared/currency';
import type { CompareSecurityItem, Security } from '@/shared/types';

const DEFAULT_COMPARE_FIGIS = ['BBG001S5V8V9', 'BBG001S5K8S5', 'BBG001S5SJG6'];
const ANCHOR_ETFS = ['IWVL', 'XDEV', 'EFV', 'VLUE', 'VTV', 'DFIV', 'AVDV'];

const PIOTROSKI_ROWS: Array<{ key: keyof Security['piotroskiSignals']; label: string }> = [
  { key: 'roaPositive', label: 'ROA > 0' },
  { key: 'cfoPositive', label: 'CFO > 0' },
  { key: 'roaImproving', label: 'ΔROA > 0' },
  { key: 'accrualQuality', label: 'CFO > Net Income' },
  { key: 'leverageDecreasing', label: 'Lower Leverage' },
  { key: 'liquidityImproving', label: 'Higher Current Ratio' },
  { key: 'noDilution', label: 'No Share Dilution' },
  { key: 'grossMarginImproving', label: 'Higher Gross Margin' },
  { key: 'assetTurnoverImproving', label: 'Higher Asset Turnover' },
];

interface SearchRow {
  shareClassFigi: string;
  name: string;
  countryCode: string;
  gicsSector: string;
  primaryTicker: string;
  primaryMic: string;
}

export function ComparePage() {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const [figis, setFigis] = useState<string[]>(() => {
    const param = searchParams.get('figis');
    if (param) {
      const parsed = Array.from(new Set(param.split(',').map((s) => s.trim()).filter(Boolean))).slice(0, 4);
      if (parsed.length >= 2) return parsed;
      if (parsed.length === 1) {
        const fallback = DEFAULT_COMPARE_FIGIS.find((f) => f !== parsed[0]) ?? DEFAULT_COMPARE_FIGIS[0];
        return [parsed[0], fallback];
      }
    }
    return DEFAULT_COMPARE_FIGIS;
  });

  const [range, setRange] = useState<'1M' | '3M' | '6M' | '1Y'>(() => {
    const r = searchParams.get('range');
    return r === '1M' || r === '3M' || r === '6M' || r === '1Y' ? r : '6M';
  });

  const [items, setItems] = useState<CompareSecurityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchRow[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const nextParams = new URLSearchParams();
    nextParams.set('figis', figis.join(','));
    if (range !== '6M') nextParams.set('range', range);
    setSearchParams(nextParams, { replace: true });
  }, [figis, range, setSearchParams]);

  useEffect(() => {
    if (figis.length < 2) return;
    const url = `/api/compare?figis=${encodeURIComponent(figis.join(','))}&range=${range}`;
    const cached = peekCachedJson<{ items?: CompareSecurityItem[] }>(url);
    if (cached) {
      setItems(cached.items ?? []);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    cachedFetchJson<{ items?: CompareSecurityItem[] }>(url)
      .then((data) => {
        if (!cancelled) setItems(data.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [figis, range]);

  useEffect(() => {
    if (!query.trim()) {
      setSearchHits([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query.trim())}&limit=8`)
        .then((r) => r.json() as Promise<{ hits?: SearchRow[] }>)
        .then((d) => setSearchHits((d.hits ?? []).filter((h) => !figis.includes(h.shareClassFigi))))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [query, figis]);

  const addFigi = (figi: string) => {
    if (figis.length >= 4 || figis.includes(figi)) return;
    setFigis((prev) => [...prev, figi]);
    setQuery('');
    setSearchHits([]);
  };

  const removeFigi = (figi: string) => {
    if (figis.length <= 2) return;
    setFigis((prev) => prev.filter((f) => f !== figi));
  };

  const copyShareUrl = () => {
    try {
      void navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const bestIdx = (vals: number[], higherIsBetter: boolean): number => {
    let best = -1;
    for (let i = 0; i < vals.length; i += 1) {
      const v = vals[i];
      if (!Number.isFinite(v) || (!higherIsBetter && v <= 0)) continue;
      if (best === -1 || (higherIsBetter ? v > vals[best] : v < vals[best])) {
        best = i;
      }
    }
    return best;
  };

  const valuationRows: Array<{
    label: string;
    values: string[];
    best: number;
  }> = [
    {
      label: 'Primary Price',
      values: items.map((it) => formatCurrencyValue(it.primaryListing.lastPrice, it.primaryListing.currency)),
      best: -1,
    },
    {
      label: `${range} Return`,
      values: items.map((it) => formatPct(it.periodReturnPct)),
      best: bestIdx(
        items.map((it) => it.periodReturnPct),
        true,
      ),
    },
    {
      label: 'Market Cap (USD)',
      values: items.map((it) => `$${it.security.marketCapUsdBillions.toFixed(1)}B`),
      best: -1,
    },
    {
      label: 'Forward P/E',
      values: items.map((it) => formatMultiple(it.security.fwdPe)),
      best: bestIdx(
        items.map((it) => it.security.fwdPe),
        false,
      ),
    },
    {
      label: 'Price / Book (P/B)',
      values: items.map((it) => formatMultiple(it.security.pbRatio)),
      best: bestIdx(
        items.map((it) => it.security.pbRatio),
        false,
      ),
    },
    {
      label: 'EV / CFO',
      values: items.map((it) => (it.security.evToCfo > 0 ? formatMultiple(it.security.evToCfo) : 'N/A (Fin)')),
      best: bestIdx(
        items.map((it) => it.security.evToCfo),
        false,
      ),
    },
    {
      label: 'FCF Yield',
      values: items.map((it) => `${it.security.fcfYieldPct.toFixed(1)}%`),
      best: bestIdx(
        items.map((it) => it.security.fcfYieldPct),
        true,
      ),
    },
    {
      label: 'Dividend Yield',
      values: items.map((it) => `${it.security.dividendYieldPct.toFixed(2)}%`),
      best: bestIdx(
        items.map((it) => it.security.dividendYieldPct),
        true,
      ),
    },
    {
      label: 'Buyback Yield',
      values: items.map((it) => `${it.security.buybackYieldPct.toFixed(2)}%`),
      best: bestIdx(
        items.map((it) => it.security.buybackYieldPct),
        true,
      ),
    },
    {
      label: 'Total Shareholder Yield',
      values: items.map((it) => `${it.security.shareholderYieldPct.toFixed(2)}%`),
      best: bestIdx(
        items.map((it) => it.security.shareholderYieldPct),
        true,
      ),
    },
    {
      label: 'Piotroski F-Score',
      values: items.map((it) => `${it.security.piotroskiFScore} / 9`),
      best: bestIdx(
        items.map((it) => it.security.piotroskiFScore),
        true,
      ),
    },
    {
      label: 'Anchor ETF Overlap',
      values: items.map((it) => `${it.security.etfOverlapCount} / 7`),
      best: bestIdx(
        items.map((it) => it.security.etfOverlapCount),
        true,
      ),
    },
    {
      label: 'AI Value-Trap Status',
      values: items.map((it) => (it.valueTrapReport?.thesisStatus ?? 'intact').replace(/_/g, ' ')),
      best: -1,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--ink-primary)' }}>
            {t('compare.title')}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {t('compare.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={copyShareUrl}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--ink-secondary)' }}
        >
          {copied ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--positive)' }} /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? t('compare.copied') : t('compare.copyLink')}
        </button>
      </div>

      {/* Active Comparison Chips + Add Security Search */}
      <section
        className="rounded-xl border p-4 space-y-3"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {items.map((item, idx) => {
            const color = COMPARE_SERIES_COLORS[idx % COMPARE_SERIES_COLORS.length];
            return (
              <div
                key={item.security.shareClassFigi}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)' }}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                <Link
                  to={`/stocks/${item.security.shareClassFigi}`}
                  className="hover:underline"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <span className="font-mono-num mr-1.5" style={{ color: 'var(--accent-blue)' }}>
                    {item.primaryListing.localTicker}
                  </span>
                  {item.security.name} ({item.security.countryCode})
                </Link>
                {figis.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeFigi(item.security.shareClassFigi)}
                    className="p-0.5 rounded hover:opacity-75 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                    aria-label={`Remove ${item.security.name}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {figis.length < 4 && (
          <div className="relative max-w-md">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border" style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)' }}>
              <Search className="w-4 h-4" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('compare.addPlaceholder')}
                className="flex-1 bg-transparent text-sm outline-none"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>
            {searchHits.length > 0 && (
              <div
                className="absolute z-20 mt-1 w-full rounded-lg border divide-y overflow-hidden"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                {searchHits.map((h) => (
                  <button
                    key={h.shareClassFigi}
                    type="button"
                    onClick={() => addFigi(h.shareClassFigi)}
                    className="w-full px-3 py-2 flex items-center justify-between text-left text-xs cursor-pointer hover:opacity-85"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    <span>
                      <strong className="font-mono-num mr-1.5" style={{ color: 'var(--accent-blue)' }}>
                        {h.primaryTicker}
                      </strong>
                      {h.name} ({h.countryCode})
                    </span>
                    <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent-blue)' }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {loading && items.length === 0 ? (
        <div className="h-80 rounded-xl animate-pulse" style={{ background: 'var(--bg-surface-subtle)' }} />
      ) : (
        <>
          {/* Normalized Return Chart (TV v5) */}
          <CompareReturnChart
            items={items}
            range={range}
            onRangeChange={setRange}
            title={t('compare.returnChart')}
          />

          {/* Valuation & Shareholder Return Matrix */}
          <section
            className="rounded-xl border overflow-hidden"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                {t('compare.valuationMatrix')}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-xs uppercase tracking-wider"
                    style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
                  >
                    <th className="py-3 px-4 font-semibold">Metric</th>
                    {items.map((it, idx) => (
                      <th key={it.security.shareClassFigi} className="py-3 px-4 font-semibold text-right">
                        <Link to={`/stocks/${it.security.shareClassFigi}`} className="inline-flex items-center gap-1.5 hover:underline">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ background: COMPARE_SERIES_COLORS[idx % COMPARE_SERIES_COLORS.length] }}
                          />
                          <span className="font-mono-num" style={{ color: 'var(--ink-primary)' }}>
                            {it.primaryListing.localTicker}
                          </span>
                          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            ({it.security.countryCode})
                          </span>
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {valuationRows.map((row) => (
                    <tr key={row.label}>
                      <td className="py-2.5 px-4 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                        {row.label}
                      </td>
                      {row.values.map((val, idx) => (
                        <td
                          key={`${row.label}-${items[idx]?.security.shareClassFigi ?? idx}`}
                          className="py-2.5 px-4 text-right font-mono-num text-xs"
                          style={{
                            fontWeight: row.best === idx ? 700 : 500,
                            color: row.best === idx ? 'var(--positive)' : 'var(--ink-primary)',
                            background: row.best === idx ? 'var(--positive-soft)' : 'transparent',
                          }}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Piotroski 9-Signal Side-by-Side + 7-ETF Membership */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section
              className="lg:col-span-7 rounded-xl border overflow-hidden"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
            >
              <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                  {t('compare.piotroskiMatrix')}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-muted)' }}>
                      <th className="py-2.5 px-4 font-semibold">Signal</th>
                      {items.map((it) => (
                        <th key={it.security.shareClassFigi} className="py-2.5 px-3 font-mono-num text-center font-bold">
                          {it.primaryListing.localTicker} ({it.security.piotroskiFScore}/9)
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {PIOTROSKI_ROWS.map((sig) => (
                      <tr key={sig.key}>
                        <td className="py-2 px-4 font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          {sig.label}
                        </td>
                        {items.map((it) => {
                          const pass = it.security.piotroskiSignals[sig.key];
                          return (
                            <td key={`${sig.key}-${it.security.shareClassFigi}`} className="py-2 px-3 text-center">
                              {pass ? (
                                <CheckCircle2 className="w-4 h-4 inline" style={{ color: 'var(--positive)' }} aria-label="Pass" />
                              ) : (
                                <XCircle className="w-4 h-4 inline" style={{ color: 'var(--negative)' }} aria-label="Fail" />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              className="lg:col-span-5 rounded-xl border overflow-hidden"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
            >
              <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                  {t('compare.etfMatrix')}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-muted)' }}>
                      <th className="py-2.5 px-4 font-semibold">ETF</th>
                      {items.map((it) => (
                        <th key={it.security.shareClassFigi} className="py-2.5 px-3 font-mono-num text-right font-bold">
                          {it.primaryListing.localTicker}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {ANCHOR_ETFS.map((etfTicker) => (
                      <tr key={etfTicker}>
                        <td className="py-2 px-4 font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                          <Link to={`/etfs/${etfTicker}`} className="hover:underline">
                            {etfTicker}
                          </Link>
                        </td>
                        {items.map((it) => {
                          const match = it.etfHoldings.find((h) => h.etfTicker === etfTicker);
                          return (
                            <td key={`${etfTicker}-${it.security.shareClassFigi}`} className="py-2 px-3 text-right font-mono-num">
                              {match ? (
                                <span className="font-semibold" style={{ color: 'var(--positive)' }}>
                                  {match.weightPct.toFixed(2)}%
                                </span>
                              ) : (
                                <span style={{ color: 'var(--ink-muted)' }}>—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

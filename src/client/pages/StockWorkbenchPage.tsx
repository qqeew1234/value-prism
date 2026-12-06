import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Award,
  Layers,
  Star,
  FileSearch,
} from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { useAuth } from '@/client/lib/auth';
import { ValuePrismChart } from '@/client/components/charts/ValuePrismChart';
import { AiProvenanceBadge } from '@/client/components/compliance/AiProvenanceBadge';
import { MarketDelayBadge } from '@/client/components/compliance/MarketDelayBadge';
import { ResearchCopilotPanel } from '@/client/components/copilot/ResearchCopilotPanel';
import { formatCurrencyValue, formatMultiple, formatPct, normalizeLondonPence } from '@/shared/currency';
import type {
  ChartEventMarker,
  DailyBar,
  EtfHoldingSnapshot,
  ExchangeListing,
  NewsEventCluster,
  RegulatoryFiling,
  Security,
  ValueTrapReport,
} from '@/shared/types';

interface StockDetailResponse {
  security: Security;
  listings: ExchangeListing[];
  etfHoldings: EtfHoldingSnapshot[];
  valueTrapReport: ValueTrapReport | null;
  sectorMedians: {
    fwdPe: number;
    pbRatio: number;
    evToCfo: number;
    fcfYieldPct: number;
    shareholderYieldPct: number;
  };
  peers: Array<Security & { primaryTicker: string; primaryMic: string; thesisStatus: string }>;
  news: NewsEventCluster[];
  filings: RegulatoryFiling[];
  groundingQuota: { monthlyUsed: number; monthlyCap: number; dailyUsed: number; dailyCap: number };
}

const PIOTROSKI_LABELS: Array<{ key: keyof Security['piotroskiSignals']; label: string; group: string }> = [
  { key: 'roaPositive', label: 'ROA > 0', group: 'Profitability' },
  { key: 'cfoPositive', label: 'CFO > 0', group: 'Profitability' },
  { key: 'roaImproving', label: 'ΔROA > 0', group: 'Profitability' },
  { key: 'accrualQuality', label: 'CFO > Net Income', group: 'Profitability' },
  { key: 'leverageDecreasing', label: 'Lower Leverage', group: 'Balance Sheet' },
  { key: 'liquidityImproving', label: 'Higher Current Ratio', group: 'Balance Sheet' },
  { key: 'noDilution', label: 'No Share Dilution', group: 'Balance Sheet' },
  { key: 'grossMarginImproving', label: 'Higher Gross Margin', group: 'Efficiency' },
  { key: 'assetTurnoverImproving', label: 'Higher Asset Turnover', group: 'Efficiency' },
];

export function StockWorkbenchPage() {
  const { figi } = useParams<{ figi: string }>();
  const { t } = useI18n();
  const { watchlistFigis, toggleWatchlist } = useAuth();

  const [detail, setDetail] = useState<StockDetailResponse | null>(null);
  const [activeListingId, setActiveListingId] = useState<string>('');
  const [range, setRange] = useState<'1M' | '3M' | '6M' | '1Y'>('6M');
  const [bars, setBars] = useState<DailyBar[]>([]);
  const [markers, setMarkers] = useState<ChartEventMarker[]>([]);
  const [activeTab, setActiveTab] = useState<'news' | 'filings' | 'etfs'>('news');
  const [forensicAudit, setForensicAudit] = useState<{ audit: ValueTrapReport; geminiMode: string } | null>(null);
  const [runningForensic, setRunningForensic] = useState(false);

  const runForensicAudit = async () => {
    if (!figi || runningForensic) return;
    setRunningForensic(true);
    try {
      const res = await fetch(`/api/stocks/${encodeURIComponent(figi)}/forensic-audit`, { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as { audit: ValueTrapReport; geminiMode: string };
        setForensicAudit(data);
      }
    } finally {
      setRunningForensic(false);
    }
  };

  useEffect(() => {
    if (!figi) return;
    fetch(`/api/stocks/${encodeURIComponent(figi)}`)
      .then((r) => r.json() as Promise<StockDetailResponse>)
      .then((d) => {
        setDetail(d);
        const primary = d.listings.find((l) => l.isPrimary) ?? d.listings[0];
        if (primary) setActiveListingId(primary.id);
      })
      .catch(() => {});
  }, [figi]);

  useEffect(() => {
    if (!figi || !activeListingId) return;
    fetch(`/api/stocks/${encodeURIComponent(figi)}/bars?listingId=${encodeURIComponent(activeListingId)}&range=${range}`)
      .then((r) => r.json() as Promise<{ bars?: DailyBar[]; markers?: ChartEventMarker[] }>)
      .then((d) => {
        setBars(d.bars ?? []);
        setMarkers(d.markers ?? []);
      })
      .catch(() => {});
  }, [figi, activeListingId, range]);

  if (!detail) {
    return <div className="h-96 rounded-xl animate-pulse" style={{ background: 'var(--bg-surface-subtle)' }} />;
  }

  const { security, listings, etfHoldings, valueTrapReport, sectorMedians, peers, news, filings, groundingQuota } = detail;
  const activeListing = listings.find((l) => l.id === activeListingId) ?? listings[0];
  const gbpNorm = normalizeLondonPence(activeListing.lastPrice, activeListing.currency);
  const pos = activeListing.dayChangePct >= 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left 65% (8 cols): Header, Chart, Quantitative Strip, Peers, Tabs */}
      <div className="xl:col-span-8 space-y-6">
        {/* Equity Header */}
        <section
          className="rounded-xl border p-5 space-y-4"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded" style={{ background: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' }}>
                  {security.shareClassFigi}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded" style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-secondary)' }}>
                  {security.countryCode} · {security.gicsSector}
                </span>
                {security.etfOverlapCount >= 3 && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full" style={{ background: 'var(--positive-soft)', color: 'var(--positive-ink)' }}>
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    Consensus Global Value ({security.etfOverlapCount}/7 ETFs)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold" style={{ color: 'var(--ink-primary)' }}>
                  {security.name}
                </h1>
                <button
                  type="button"
                  onClick={() => void toggleWatchlist(security.shareClassFigi)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{
                    background: watchlistFigis.has(security.shareClassFigi) ? 'var(--warning-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: watchlistFigis.has(security.shareClassFigi) ? 'var(--warning)' : 'var(--border-subtle)',
                    color: watchlistFigis.has(security.shareClassFigi) ? 'var(--warning-ink)' : 'var(--ink-secondary)',
                  }}
                >
                  <Star className="w-3.5 h-3.5" fill={watchlistFigis.has(security.shareClassFigi) ? 'currentColor' : 'none'} aria-hidden="true" />
                  {watchlistFigis.has(security.shareClassFigi) ? 'Watched' : 'Watch'}
                </button>
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
                ISIN <span className="font-mono-num">{security.isin}</span> · {security.gicsIndustry} · Market Cap{' '}
                <span className="font-mono-num font-semibold">${security.marketCapUsdBillions.toFixed(1)}B</span>
              </p>
            </div>

            <div className="text-right">
              <div className="font-mono-num text-3xl font-bold" style={{ color: 'var(--ink-primary)' }}>
                {formatCurrencyValue(activeListing.lastPrice, activeListing.currency)}
              </div>
              <div className="flex items-center justify-end gap-2 mt-1">
                <span
                  className="font-mono-num text-sm font-bold"
                  style={{ color: pos ? 'var(--positive)' : 'var(--negative)' }}
                >
                  {formatPct(activeListing.dayChangePct)}
                </span>
                {gbpNorm.wasPence && (
                  <span className="font-mono-num text-xs" style={{ color: 'var(--ink-muted)' }}>
                    (£{gbpNorm.price.toFixed(2)} GBP normalized)
                  </span>
                )}
              </div>
              <div className="mt-2">
                <MarketDelayBadge
                  delayType={activeListing.delayType}
                  ianaTimezone={activeListing.ianaTimezone}
                  mic={activeListing.mic}
                />
              </div>
            </div>
          </div>

          {/* Multi-Exchange Listing Switcher + ETF Membership Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold mr-1" style={{ color: 'var(--ink-muted)' }}>
                Venues:
              </span>
              {listings.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setActiveListingId(l.id)}
                  className="px-2.5 py-1 rounded-md border text-xs font-mono-num font-semibold cursor-pointer"
                  style={{
                    background: l.id === activeListing.id ? 'var(--accent-blue-soft)' : 'var(--bg-surface-subtle)',
                    borderColor: l.id === activeListing.id ? 'var(--accent-blue-border)' : 'var(--border-subtle)',
                    color: l.id === activeListing.id ? 'var(--accent-blue)' : 'var(--ink-secondary)',
                  }}
                >
                  {l.localTicker} ({l.mic} · {l.currency}){l.isPrimary ? ' ★' : ''}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {etfHoldings.map((h) => (
                <Link
                  key={h.id}
                  to={`/screener?etfs=${h.etfTicker}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono-num border hover:opacity-80"
                  style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                >
                  <Layers className="w-3 h-3" aria-hidden="true" />
                  {h.etfTicker} {h.weightPct.toFixed(2)}%
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* TradingView Lightweight Charts v5 */}
        <ValuePrismChart
          bars={bars}
          markers={markers}
          currency={activeListing.currency}
          range={range}
          onRangeChange={setRange}
        />

        {/* MSCI 3-Factor Value Scorecard + Piotroski F-Score 9-Signal Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section
            className="rounded-xl border p-5 space-y-3"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
          >
            <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
              {t('stock.msci')}
            </h2>
            <div className="space-y-2.5 text-sm">
              {[
                { label: 'Forward P/E', val: formatMultiple(security.fwdPe), med: formatMultiple(sectorMedians.fwdPe), better: security.fwdPe <= sectorMedians.fwdPe },
                { label: 'Price / Book (P/B)', val: formatMultiple(security.pbRatio), med: formatMultiple(sectorMedians.pbRatio), better: security.pbRatio <= sectorMedians.pbRatio },
                {
                  label: 'EV / Operating Cash Flow',
                  val: security.evToCfo > 0 ? formatMultiple(security.evToCfo) : 'N/A (GICS 40)',
                  med: sectorMedians.evToCfo > 0 ? formatMultiple(sectorMedians.evToCfo) : 'Excluded',
                  better: security.evToCfo > 0 && security.evToCfo <= sectorMedians.evToCfo,
                },
                { label: 'Free Cash Flow Yield', val: `${security.fcfYieldPct.toFixed(1)}%`, med: `${sectorMedians.fcfYieldPct.toFixed(1)}%`, better: security.fcfYieldPct >= sectorMedians.fcfYieldPct },
                { label: 'Total Shareholder Yield', val: `${security.shareholderYieldPct.toFixed(2)}%`, med: `${sectorMedians.shareholderYieldPct.toFixed(2)}%`, better: security.shareholderYieldPct >= sectorMedians.shareholderYieldPct },
              ].map((m) => (
                <div
                  key={m.label}
                  className="flex items-center justify-between py-2 px-3 rounded-lg"
                  style={{ background: 'var(--bg-surface-subtle)' }}
                >
                  <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    {m.label}
                  </span>
                  <div className="text-right font-mono-num">
                    <span className="font-bold mr-2" style={{ color: m.better ? 'var(--positive)' : 'var(--ink-primary)' }}>
                      {m.val}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      med {m.med}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section
            className="rounded-xl border p-5 space-y-3"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                {t('stock.piotroski')}
              </h2>
              <span
                className="font-mono-num text-sm font-bold px-2.5 py-0.5 rounded-md"
                style={{
                  background: security.piotroskiFScore >= 7 ? 'var(--positive-soft)' : 'var(--warning-soft)',
                  color: security.piotroskiFScore >= 7 ? 'var(--positive-ink)' : 'var(--warning-ink)',
                }}
              >
                {security.piotroskiFScore} / 9
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PIOTROSKI_LABELS.map((item) => {
                const pass = security.piotroskiSignals[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border text-xs"
                    style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
                      {item.label}
                    </span>
                    {pass ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--positive)' }} aria-label="Pass" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--negative)' }} aria-label="Fail" />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Global Developed Sector Peer Comparison */}
        <section
          className="rounded-xl border overflow-hidden"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
              {t('stock.peers')} — {security.gicsSector}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-muted)' }}>
                  <th className="py-2.5 px-4 font-semibold">Peer</th>
                  <th className="py-2.5 px-3 font-semibold">Country</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Fwd P/E</th>
                  <th className="py-2.5 px-3 font-semibold text-right">P/B</th>
                  <th className="py-2.5 px-3 font-semibold text-right">FCF Yield</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Sh. Yield</th>
                  <th className="py-2.5 px-4 font-semibold text-center">F-Score</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {peers.map((p) => {
                  const isCurrent = p.id === security.id;
                  return (
                    <tr key={p.id} style={{ background: isCurrent ? 'var(--accent-blue-soft)' : 'transparent' }}>
                      <td className="py-2.5 px-4 font-semibold">
                        <Link to={`/stocks/${p.shareClassFigi}`} className="hover:underline" style={{ color: 'var(--accent-blue)' }}>
                          <span className="font-mono-num mr-1.5">{p.primaryTicker}</span>
                          <span style={{ color: 'var(--ink-primary)' }}>{p.name}</span>
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 font-mono-num">{p.countryCode}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{formatMultiple(p.fwdPe)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{formatMultiple(p.pbRatio)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{p.fcfYieldPct.toFixed(1)}%</td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-semibold" style={{ color: 'var(--positive)' }}>
                        {p.shareholderYieldPct.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono-num font-bold">{p.piotroskiFScore}/9</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bottom Tabs: News / Filings / ETF Weights */}
        <section
          className="rounded-xl border overflow-hidden"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex border-b px-4 pt-3 gap-4 text-sm font-semibold" style={{ borderColor: 'var(--border-subtle)' }}>
            {(
              [
                ['news', `Catalyst News (${news.length})`],
                ['filings', `Primary Filings (${filings.length})`],
                ['etfs', `Anchor ETF Weights (${etfHoldings.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className="pb-2.5 border-b-2 cursor-pointer transition-colors"
                style={{
                  borderColor: activeTab === id ? 'var(--accent-blue)' : 'transparent',
                  color: activeTab === id ? 'var(--accent-blue)' : 'var(--ink-muted)',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-5">
            {activeTab === 'news' && (
              <div className="space-y-4">
                {news.map((n) => (
                  <div key={n.id} className="space-y-1.5 pb-4 border-b last:border-b-0 last:pb-0" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase" style={{ color: 'var(--accent-blue)' }}>
                        {n.catalystType.replace('_', ' ')}
                      </span>
                      <AiProvenanceBadge provenance={n.aiProvenance} />
                    </div>
                    <div className="text-sm font-bold">{n.englishHeadline}</div>
                    <ul className="list-disc pl-5 text-xs space-y-1" style={{ color: 'var(--ink-secondary)' }}>
                      {n.aiSummaryBullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap gap-3 pt-1">
                      {n.sources.map((s) => (
                        <a
                          key={s.id}
                          href={s.canonicalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                          style={{ color: 'var(--accent-blue)' }}
                        >
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          {s.sourceDomain}
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
                {news.length === 0 && <div className="text-sm" style={{ color: 'var(--ink-muted)' }}>No recent catalyst clusters recorded for this issuer.</div>}
              </div>
            )}

            {activeTab === 'filings' && (
              <div className="space-y-3">
                {filings.map((f) => (
                  <div key={f.id} className="rounded-lg border p-3.5 space-y-1.5" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                        {f.regime} · {f.docCode}
                      </span>
                      <span className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                        {f.filedAt.slice(0, 10)}
                      </span>
                    </div>
                    <div className="text-sm font-semibold">{f.title}</div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>{f.aiSummary}</p>
                    <a
                      href={f.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                      style={{ color: 'var(--accent-blue)' }}
                    >
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      Open Official Regulatory Filing
                    </a>
                  </div>
                ))}
                {filings.length === 0 && <div className="text-sm" style={{ color: 'var(--ink-muted)' }}>No primary filings indexed in current window.</div>}
              </div>
            )}

            {activeTab === 'etfs' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {etfHoldings.map((h) => (
                  <div key={h.id} className="rounded-lg border p-3.5 flex items-center justify-between" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <div className="font-mono-num font-bold text-sm">{h.etfTicker}</div>
                      <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>As of {h.asOfDate}</div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="text-base font-bold" style={{ color: 'var(--accent-blue)' }}>{h.weightPct.toFixed(2)}%</div>
                      <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>${h.marketValueUsdMillions.toFixed(1)}M</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Right 35% (4 cols): Docked Gemini 4 Value-Trap Card + Streaming Research Copilot */}
      <aside className="xl:col-span-4 space-y-6">
        {valueTrapReport && (
          <section
            className="rounded-xl border p-5 space-y-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-ai)' }}>
                  Value Thesis vs. Value Trap
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className="px-2.5 py-1 rounded-full text-xs font-bold uppercase"
                    style={{
                      background:
                        valueTrapReport.thesisStatus === 'strengthening'
                          ? 'var(--positive-soft)'
                          : valueTrapReport.thesisStatus === 'value_trap_risk'
                            ? 'var(--negative-soft)'
                            : valueTrapReport.thesisStatus === 'watch_caution'
                              ? 'var(--warning-soft)'
                              : 'var(--accent-blue-soft)',
                      color:
                        valueTrapReport.thesisStatus === 'strengthening'
                          ? 'var(--positive-ink)'
                          : valueTrapReport.thesisStatus === 'value_trap_risk'
                            ? 'var(--negative-ink)'
                            : valueTrapReport.thesisStatus === 'watch_caution'
                              ? 'var(--warning-ink)'
                              : 'var(--accent-blue)',
                    }}
                  >
                    {valueTrapReport.thesisStatus.replace('_', ' ')}
                  </span>
                  <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                    Cap Alloc: <strong className="uppercase">{valueTrapReport.capitalAllocationScore}</strong>
                  </span>
                </div>
              </div>
              <AiProvenanceBadge provenance={valueTrapReport.aiProvenance} />
            </div>

            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--positive)' }}>
                Bull Case & Value Drivers
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {valueTrapReport.bullCaseSummary}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--negative)' }}>
                Bear Case & Value-Trap Risks
              </div>
              <ul className="list-disc pl-5 text-xs space-y-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {valueTrapReport.bearCaseAndTrapRisks.map((risk) => (
                  <li key={risk}>{risk}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                12-Month Catalysts
              </div>
              <div className="flex flex-wrap gap-1.5">
                {valueTrapReport.keyCatalystsNext12m.map((cat) => (
                  <span
                    key={cat}
                    className="text-xs px-2.5 py-1 rounded-md border"
                    style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            {valueTrapReport.missingContextFlags.length > 0 && (
              <div
                className="rounded-lg border p-3 text-xs space-y-1"
                style={{ background: 'var(--warning-soft)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
              >
                <div className="font-bold inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Explicit Missing Context Flags (Anti-Hallucination)
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {valueTrapReport.missingContextFlags.map((flag) => (
                    <li key={flag}>{flag}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => void runForensicAudit()}
                disabled={runningForensic}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
              >
                <FileSearch className="w-3.5 h-3.5" style={{ color: 'var(--accent-ai)' }} aria-hidden="true" />
                {runningForensic ? 'Running Tier 3 Audit…' : 'Run Quarterly Forensic Audit (gemini-4-carbon)'}
              </button>
              {forensicAudit && (
                <div className="mt-2.5 rounded-lg border p-3 text-xs space-y-1.5" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between font-mono-num">
                    <span className="font-bold" style={{ color: 'var(--accent-ai)' }}>
                      {forensicAudit.audit.aiProvenance.modelId}
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>mode: {forensicAudit.geminiMode}</span>
                  </div>
                  <p style={{ color: 'var(--ink-secondary)' }}>{forensicAudit.audit.bullCaseSummary}</p>
                </div>
              )}
            </div>
          </section>
        )}

        <ResearchCopilotPanel
          figi={security.shareClassFigi}
          securityName={security.name}
          initialQuota={groundingQuota}
        />
      </aside>
    </div>
  );
}

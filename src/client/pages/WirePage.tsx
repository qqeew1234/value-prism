import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FileCheck2, Newspaper } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { AiProvenanceBadge } from '@/client/components/compliance/AiProvenanceBadge';
import type { FilingRegime, NewsEventCluster, RegulatoryFiling } from '@/shared/types';

interface WireResponse {
  news: NewsEventCluster[];
  filings: RegulatoryFiling[];
}

export function WirePage() {
  const { t } = useI18n();
  const [data, setData] = useState<WireResponse>({ news: [], filings: [] });
  const [regime, setRegime] = useState<'' | FilingRegime>('');
  const [catalystType, setCatalystType] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (regime) params.set('regime', regime);
    if (catalystType) params.set('catalystType', catalystType);
    if (q.trim()) params.set('q', q.trim());

    fetch(`/api/wire?${params.toString()}`)
      .then((r) => r.json() as Promise<WireResponse>)
      .then((d) => setData(d))
      .catch(() => {});
  }, [regime, catalystType, q]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold" style={{ color: 'var(--ink-primary)' }}>
          {t('wire.title')}
        </h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
          {t('wire.subtitle')}
        </p>
      </div>

      {/* Filters */}
      <section
        className="rounded-xl border p-4 flex flex-wrap items-center gap-3"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
      >
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by ticker, company, or filing code…"
          className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
        />

        <select
          value={catalystType}
          onChange={(e) => setCatalystType(e.target.value)}
          className="px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
        >
          <option value="">All Catalysts</option>
          <option value="buyback">Buyback</option>
          <option value="dividend">Dividend</option>
          <option value="insider_cluster">Insider Cluster</option>
          <option value="activist_stake">Activist &gt;5%</option>
          <option value="governance_reform">Governance Reform</option>
          <option value="mna_spinoff">M&amp;A / Spin-off</option>
          <option value="earnings_guidance">Earnings Guidance</option>
        </select>

        <select
          value={regime}
          onChange={(e) => setRegime(e.target.value as '' | FilingRegime)}
          className="px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border-default)', color: 'var(--ink-primary)' }}
        >
          <option value="">All Filing Regimes</option>
          <option value="SEC_EDGAR">US SEC EDGAR</option>
          <option value="JP_EDINET">Japan FSA EDINET v2</option>
          <option value="UK_RNS">UK LSE RNS / FCA</option>
          <option value="EU_ESAP">EU ESAP Bridge</option>
        </select>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Deduplicated News Event Clusters */}
        <section
          className="lg:col-span-7 rounded-xl border p-5 space-y-4"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
            <h2 className="text-base font-bold">Deduplicated Catalyst News Clusters ({data.news.length})</h2>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {data.news.map((c) => (
              <article key={c.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/stocks/${c.shareClassFigi}`}
                      className="font-mono-num text-xs font-bold px-2 py-0.5 rounded"
                      style={{ background: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' }}
                    >
                      {c.primaryTicker} · {c.countryCode}
                    </Link>
                    <span className="text-xs font-semibold uppercase" style={{ color: 'var(--ink-muted)' }}>
                      {c.catalystType.replace('_', ' ')}
                    </span>
                  </div>
                  <AiProvenanceBadge provenance={c.aiProvenance} />
                </div>

                <h3 className="text-[15px] font-bold leading-snug">{c.englishHeadline}</h3>
                <ul className="list-disc pl-5 text-sm space-y-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {c.aiSummaryBullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                  {c.sources.map((s) => (
                    <a
                      key={s.id}
                      href={s.canonicalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium hover:underline"
                      style={{ color: 'var(--accent-blue)' }}
                    >
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      {s.sourceDomain} ({s.language.toUpperCase()})
                    </a>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Official Regulatory Filings */}
        <section
          className="lg:col-span-5 rounded-xl border p-5 space-y-4"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4" style={{ color: 'var(--positive)' }} aria-hidden="true" />
            <h2 className="text-base font-bold">Official Regulatory Filings ({data.filings.length})</h2>
          </div>

          <div className="space-y-3">
            {data.filings.map((f) => (
              <div key={f.id} className="rounded-lg border p-4 space-y-2" style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                    {f.regime} · {f.docCode}
                  </span>
                  <Link to={`/stocks/${f.shareClassFigi}`} className="font-mono-num font-bold hover:underline">
                    {f.primaryTicker} ({f.countryCode})
                  </Link>
                </div>
                <div className="text-sm font-bold leading-snug">{f.title}</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {f.aiSummary}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <a
                    href={f.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                    style={{ color: 'var(--accent-blue)' }}
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    Official Source
                  </a>
                  <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {f.filedAt.slice(0, 10)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

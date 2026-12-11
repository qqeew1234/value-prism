import { Link } from 'react-router-dom';
import { ExternalLink, Newspaper } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { EmptyState } from '@/client/components/AsyncState';
import { AiProvenanceBadge } from '@/client/components/compliance/AiProvenanceBadge';
import type { WireResponse } from '../wire.types';

interface WireNewsListProps {
  data: WireResponse;
}

export function WireNewsList({ data }: WireNewsListProps) {
  const { t } = useI18n();

  return (
    <section
      className="lg:col-span-7 rounded-xl border p-5 space-y-4"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex items-center gap-2">
        <Newspaper className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
        <h2 className="text-base font-bold">
          {t('wire.newsClusters')} ({data.newsTotal ?? data.news.length})
          {(data.newsTotal ?? data.news.length) > data.news.length && (
            <span className="font-mono-num text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              {' '}· showing {data.news.length}
            </span>
          )}
        </h2>
      </div>

      <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {data.news.length === 0 && <EmptyState message={t('common.empty')} compact />}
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
  );
}

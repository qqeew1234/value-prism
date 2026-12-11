import { Link } from 'react-router-dom';
import { useI18n } from '@/client/lib/i18n';
import { ThesisBadge } from '@/client/components/thesis/ThesisBadge';
import { formatMultiple } from '@/shared/currency';
import type { EtfDetailResponse } from '../etfDetail.types';

interface HoldingsTableProps {
  ticker: string;
  holdings: EtfDetailResponse['holdings'];
}

export function HoldingsTable({ ticker, holdings }: HoldingsTableProps) {
  const { t } = useI18n();

  return (
    <section
      className="rounded-xl border overflow-hidden"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="text-base font-bold">
          {ticker} {t('etfDetail.constituentsWord')} ({holdings.length})
        </h2>
        <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
          {t('etfDetail.openWorkbenchHint')}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr
              className="border-b text-xs uppercase tracking-wider"
              style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
            >
              <th className="py-3 px-4 font-semibold">{t('etfDetail.thSecurity')}</th>
              <th className="py-3 px-3 font-semibold text-right">{t('etfDetail.thWeight')}</th>
              <th className="py-3 px-3 font-semibold text-right">Fwd P/E</th>
              <th className="py-3 px-3 font-semibold text-right">P/B</th>
              <th className="py-3 px-3 font-semibold text-right">{t('etfDetail.thYield')}</th>
              <th className="py-3 px-3 font-semibold text-center">F-Score</th>
              <th className="py-3 px-3 font-semibold text-center">{t('etfDetail.thOverlap')}</th>
              <th className="py-3 px-4 font-semibold">{t('thesis.aiThesis')}</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {holdings.map((h) => {
              return (
                <tr key={h.id} style={{ height: 52 }}>
                  <td className="py-2.5 px-4">
                    <Link to={`/stocks/${h.shareClassFigi}`} className="group block">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num font-bold group-hover:underline" style={{ color: 'var(--accent-blue)' }}>
                          {h.primaryListing.localTicker}
                        </span>
                        <span className="font-mono-num text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-surface-subtle)', color: 'var(--ink-secondary)' }}>
                          {h.countryCode} · {h.primaryListing.mic}
                        </span>
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                        {h.name} <span style={{ color: 'var(--ink-muted)' }}>· {h.gicsSector}</span>
                      </div>
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-bold" style={{ color: 'var(--accent-blue)' }}>
                    {h.weightPct.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{formatMultiple(h.fwdPe)}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{formatMultiple(h.pbRatio)}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold" style={{ color: 'var(--positive)' }}>
                    {h.shareholderYieldPct.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono-num font-bold">{h.piotroskiFScore}/9</td>
                  <td className="py-2.5 px-3 text-center font-mono-num text-xs">{h.etfOverlapCount}/7</td>
                  <td className="py-2.5 px-4">
                    <ThesisBadge status={h.thesisStatus} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

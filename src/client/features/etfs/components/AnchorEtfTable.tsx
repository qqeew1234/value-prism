import { Link } from 'react-router-dom';
import { formatMultiple, formatPct } from '@/shared/currency';
import type { EtfsResponse } from '../etf.types';

interface AnchorEtfTableProps {
  etfs: EtfsResponse['etfs'];
}

export function AnchorEtfTable({ etfs }: AnchorEtfTableProps) {
  return (
    <section
      className="rounded-xl border overflow-hidden"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr
              className="border-b text-xs uppercase tracking-wider"
              style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-default)', color: 'var(--ink-muted)' }}
            >
              <th className="py-3 px-4 font-semibold">ETF / Issuer</th>
              <th className="py-3 px-3 font-semibold">Strategy Style</th>
              <th className="py-3 px-3 font-semibold">Market Scope</th>
              <th className="py-3 px-3 font-semibold text-right">Indexed / Declared</th>
              <th className="py-3 px-3 font-semibold text-right">TER</th>
              <th className="py-3 px-3 font-semibold text-right">AUM</th>
              <th className="py-3 px-3 font-semibold text-right">P/E</th>
              <th className="py-3 px-3 font-semibold text-right">P/B</th>
              <th className="py-3 px-4 font-semibold text-right">1D %</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {etfs.map((etf) => (
              <tr key={etf.ticker} style={{ height: 54 }}>
                <td className="py-3 px-4">
                  <Link to={`/etfs/${etf.ticker}`} className="group block">
                    <span className="font-mono-num font-bold group-hover:underline" style={{ color: 'var(--accent-blue)' }}>
                      {etf.ticker}
                    </span>
                    <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {etf.name} · <span style={{ color: 'var(--ink-muted)' }}>{etf.issuer}</span>
                    </div>
                  </Link>
                </td>
                <td className="py-3 px-3">
                  <span
                    className="text-xs font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      background: etf.strategyType === 'sector_relative_value' ? 'var(--accent-blue-soft)' : 'var(--positive-soft)',
                      color: etf.strategyType === 'sector_relative_value' ? 'var(--accent-blue)' : 'var(--positive-ink)',
                    }}
                  >
                    {etf.strategyType.replace(/_/g, ' ')}
                  </span>
                </td>
                <td className="py-3 px-3 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {etf.regionScope}
                </td>
                <td className="py-3 px-3 text-right font-mono-num text-xs">
                  <span className="font-bold" style={{ color: 'var(--accent-blue)' }}>{etf.indexedHoldingsCount ?? 0}</span>
                  <span style={{ color: 'var(--ink-muted)' }}> / {etf.holdingsCount}</span>
                </td>
                <td className="py-3 px-3 text-right font-mono-num">{etf.terPct.toFixed(2)}%</td>
                <td className="py-3 px-3 text-right font-mono-num">${etf.aumBillionsUsd.toFixed(1)}B</td>
                <td className="py-3 px-3 text-right font-mono-num">{formatMultiple(etf.weightedPe)}</td>
                <td className="py-3 px-3 text-right font-mono-num">{formatMultiple(etf.weightedPb)}</td>
                <td
                  className="py-3 px-4 text-right font-mono-num font-semibold"
                  style={{ color: etf.dayChangePct >= 0 ? 'var(--positive)' : 'var(--negative)' }}
                >
                  {formatPct(etf.dayChangePct)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

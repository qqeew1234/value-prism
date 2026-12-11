import { AlertTriangle } from 'lucide-react';
import { AiProvenanceBadge } from '@/client/components/compliance/AiProvenanceBadge';
import type { ValueTrapReport } from '@/shared/types';

interface ValueTrapCardProps {
  report: ValueTrapReport | null;
}

export function ValueTrapCard({ report: valueTrapReport }: ValueTrapCardProps) {
  if (!valueTrapReport) return null;

  return (
    <section
      className="rounded-xl border p-5 space-y-4"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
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
    </section>
  );
}

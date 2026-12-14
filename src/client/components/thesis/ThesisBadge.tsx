import { useI18n } from '@/client/lib/i18n';
import type { ThesisStatus } from '@/shared/types';

/** Shared AI thesis-state pill (Screener table + ETF detail holdings). */
export function ThesisBadge({ status, compact = false }: { status: ThesisStatus; compact?: boolean }) {
  const { t } = useI18n();
  const style =
    status === 'strengthening'
      ? { bg: 'var(--positive-soft)', ink: 'var(--positive-ink)', label: t('thesis.strengthening') }
      : status === 'intact'
        ? { bg: 'var(--accent-blue-soft)', ink: 'var(--accent-blue)', label: t('thesis.intact') }
        : status === 'watch_caution'
          ? { bg: 'var(--warning-soft)', ink: 'var(--warning-ink)', label: t('thesis.watch_caution') }
          : { bg: 'var(--negative-soft)', ink: 'var(--negative-ink)', label: t('thesis.value_trap_risk') };

  return (
    <span
      className={`inline-block rounded-full font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
      style={{ background: style.bg, color: style.ink }}
    >
      {style.label}
    </span>
  );
}

import { useI18n } from '@/client/lib/i18n';
import type { ThesisStatus } from '@/shared/types';

/** Shared AI thesis-state pill (Screener table + ETF detail holdings). */
export function ThesisBadge({ status }: { status: ThesisStatus }) {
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
      className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
      style={{ background: style.bg, color: style.ink }}
    >
      {style.label}
    </span>
  );
}

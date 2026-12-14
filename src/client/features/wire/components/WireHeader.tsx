import { RefreshCw } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';

interface WireHeaderProps {
  tokenProtected: boolean | undefined;
  syncing: boolean;
  onManualSync: () => void;
}

export function WireHeader({ tokenProtected, syncing, onManualSync }: WireHeaderProps) {
  const { t } = useI18n();

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
          {t('wire.title')}
        </h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
          {t('wire.subtitle')}
        </p>
      </div>

      {/* Only offered when sync endpoints are unprotected (local dev). In
          production they require SYNC_ADMIN_TOKEN, which the browser never
          holds — showing the button would guarantee a 401 on every click. */}
      {tokenProtected === false && (
        <button
          type="button"
          onClick={onManualSync}
          disabled={syncing}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-60"
          style={{ background: 'var(--ink-primary)', color: 'var(--bg-canvas)' }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{syncing ? t('wire.runningSync') : t('wire.runSync')}</span>
        </button>
      )}
    </div>
  );
}

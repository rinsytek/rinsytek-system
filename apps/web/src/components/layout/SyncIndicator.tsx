interface SyncIndicatorProps {
  syncing?: boolean;
  online?: boolean;
}

export function SyncIndicator({ syncing = false, online = true }: SyncIndicatorProps) {
  return (
    <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-low">
      {syncing ? (
        <span className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      ) : (
        <span className={`w-2.5 h-2.5 rounded-full bg-operational animate-pulse-dot ${!online ? 'opacity-40' : ''}`} />
      )}
      <span className="text-label-sm text-ink-secondary whitespace-nowrap">
        {syncing ? 'Sincronizando…' : online ? 'En línea' : 'Desconectado'}
      </span>
    </div>
  );
}

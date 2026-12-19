import { RefreshCw, Shield } from 'lucide-react';
import type { AuctionMode } from '../types/initium';

interface TopSpeedPrivacyBarProps {
  mode: AuctionMode;
  isHostView?: boolean;
  onSwitchView?: (path: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function TopSpeedPrivacyBar({
  mode,
  isHostView = false,
  onSwitchView,
  onRefresh,
  refreshing = false,
}: TopSpeedPrivacyBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white">
            <Shield className="h-4 w-4" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-base font-bold tracking-tight text-slate-950">
              INITIUM
            </span>
            {isHostView && (
              <span className="text-xs font-semibold text-slate-400">· Yönetici</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {mode === 'live' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Canlı
            </span>
          )}
          {mode === 'recorded-live' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Kayıt
            </span>
          )}
          {mode === 'mock' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Demo
            </span>
          )}

          {!isHostView && mode === 'live' && onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
              title="Durumu yenile"
              aria-label="Durumu yenile"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          )}

          {isHostView && onSwitchView && (
            <button
              type="button"
              onClick={() => onSwitchView('/')}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Katılımcı Ekranı
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

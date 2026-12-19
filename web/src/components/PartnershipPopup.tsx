import { Users, X } from 'lucide-react';

interface PartnershipPopupProps {
  message: string | null;
  onClose: () => void;
}

export function PartnershipPopup({ message, onClose }: PartnershipPopupProps) {
  if (!message) return null;

  return (
    <div
      className="fixed left-4 right-4 top-16 z-50 mx-auto max-w-md"
      role="status"
      aria-live="polite"
    >
      <div className="animate-bid-in flex items-center gap-3 rounded-2xl border border-monad-500/35 bg-white px-4 py-3.5 shadow-xl shadow-slate-900/10">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-monad-500/10 text-monad-600">
          <Users className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-monad-600">
            Yeni Ortaklık
          </p>
          <p className="text-sm font-bold leading-snug text-slate-950">{message}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

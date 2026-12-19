import { ChevronRight, Clock, Loader2 } from 'lucide-react';
import type { AuctionSnapshot } from '../types/initium';
import { friendlyTag } from './HeroDuelSection';

interface AuctionsListProps {
  currentSnapshot: AuctionSnapshot;
  auctionIds: number[];
  latestAuctionId: number;
  cachedById: Record<number, AuctionSnapshot>;
  loadingId: number | null;
  onSelectAuction: (auctionId: number) => Promise<void>;
}

export function AuctionsList({
  currentSnapshot,
  auctionIds,
  latestAuctionId,
  cachedById,
  loadingId,
  onSelectAuction,
}: AuctionsListProps) {
  const allIds = Array.from(new Set([latestAuctionId, currentSnapshot.auctionId, ...auctionIds]))
    .filter((id) => id > 0)
    .sort((a, b) => b - a);

  const activeSnap = cachedById[latestAuctionId] ?? currentSnapshot;
  const pastIds = allIds.filter((id) => id !== latestAuctionId);
  const activeIsLive = activeSnap.status === 'LIVE';

  return (
    <div className="space-y-4">
      {/* Active / Latest Auction Highlight */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display text-lg font-bold text-slate-950">Güncel Müzayede</h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              activeIsLive
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {activeIsLive && (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            )}
            {activeIsLive ? 'Devam ediyor' : 'Bitti'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void onSelectAuction(latestAuctionId)}
          disabled={loadingId !== null}
          className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500">Müzayede #{latestAuctionId}</p>
            <p className="mt-0.5 truncate text-sm font-bold text-slate-950">
              {activeSnap.auctionId === latestAuctionId
                ? activeSnap.title
                : `Müzayede #${latestAuctionId}`}
            </p>
            {activeSnap.auctionId === latestAuctionId && activeSnap.highestBidderDisplay && (
              <p className="mt-1 truncate text-xs text-slate-500">
                Önde: {friendlyTag(activeSnap.highestBidderDisplay)}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeSnap.auctionId === latestAuctionId && (
              <span className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                {activeSnap.highestBidMon} MON
              </span>
            )}
            {loadingId === latestAuctionId ? (
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </div>
        </button>
      </section>

      {/* Past Auctions */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            <h2 className="font-display text-base font-bold text-slate-950">
              Geçmiş Müzayedeler
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">{pastIds.length} kayıt</span>
        </div>

        {pastIds.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            Henüz geçmiş müzayede kaydı yok.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pastIds.map((id) => {
              const cached = cachedById[id];
              const isSelected = currentSnapshot.auctionId === id;
              const isLoading = loadingId === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => void onSelectAuction(id)}
                  disabled={loadingId !== null}
                  className={`flex min-h-[60px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50 disabled:opacity-60 ${
                    isSelected ? 'bg-slate-50/90' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {cached ? cached.title : `Müzayede #${id}`}
                      </p>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {cached ? (cached.status === 'LIVE' ? 'Aktif' : 'Bitti') : 'Geçmiş'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {cached
                        ? cached.highestBidderDisplay
                          ? `Kazanan: ${friendlyTag(cached.highestBidderDisplay)}`
                          : `Müzayede #${id} · Teklif yok`
                        : `Müzayede #${id} · Detayları gör`}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {cached && (
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {cached.highestBidMon} MON
                      </span>
                    )}
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-300" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

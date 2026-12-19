import { useMemo, useState } from 'react';
import { ChevronDown, ExternalLink, EyeOff, ShieldCheck, Users } from 'lucide-react';
import type { AuctionSnapshot } from '../types/initium';
import { parseMon } from '../lib/mockEngine';
import { friendlyTag } from './HeroDuelSection';

interface BidFeedAndExplorerProofProps {
  snapshot: AuctionSnapshot;
}

function isPlaceholderHash(hash: string): boolean {
  return /^0x0+[0-9a-f]{0,4}$/i.test(hash);
}

export function BidFeedAndExplorerProof({ snapshot }: BidFeedAndExplorerProofProps) {
  // Always sort strictly highest amount first, newest bidIndex as tie-breaker
  const orderedBids = useMemo(
    () =>
      [...snapshot.bids].sort((a, b) => {
        const diff = parseMon(b.amountMon) - parseMon(a.amountMon);
        if (Math.abs(diff) > 1e-9) return diff;
        return b.bidIndex - a.bidIndex;
      }),
    [snapshot.bids],
  );
  const [showProof, setShowProof] = useState(false);

  const highestBid = orderedBids[0] ?? null;
  const explorerUrl = highestBid
    ? `${snapshot.explorerBaseUrl.replace(/\/+$/, '')}/tx/${highestBid.txHash}`
    : snapshot.explorerBaseUrl;
  const isMockHash = highestBid ? isPlaceholderHash(highestBid.txHash) : snapshot.mode === 'mock';
  const isLive = snapshot.status === 'LIVE';

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2">
          {isLive && <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />}
          <h2 className="font-display text-lg font-bold text-slate-950">
            {isLive ? 'Canlı Teklifler' : 'Teklifler'}
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {snapshot.bids.length} teklif · en yüksek üstte
        </span>
      </div>

      {orderedBids.length === 0 ? (
        <p className="p-6 text-center text-xs text-slate-500">
          {isLive ? 'İlk teklif bekleniyor...' : 'Henüz teklif verilmedi.'}
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {orderedBids.map((bid, idx) => {
            const isTop = idx === 0;
            return (
              <div
                key={`${bid.bidIndex}-${bid.txHash}`}
                className={`animate-bid-in flex min-h-[58px] items-center justify-between gap-3 px-5 py-3 ${
                  isTop ? 'bg-emerald-50/45' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {bid.isSyndicate ? (
                      <Users className="h-3.5 w-3.5 shrink-0 text-monad-600" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {friendlyTag(bid.displayTag)}
                    </span>
                    {isTop && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        {bid.status === 'WON' ? 'Kazandı' : 'En yüksek'}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {isTop
                      ? bid.status === 'WON'
                        ? 'Müzayede kazananı'
                        : 'Önde'
                      : bid.refunded
                        ? 'İade edildi'
                        : 'Geçildi'}
                    {bid.extendedTimer ? ' · +10 sn uzadı' : ''}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={`font-mono font-bold tabular-nums ${
                      isTop ? 'text-base text-emerald-800' : 'text-sm text-slate-900'
                    }`}
                  >
                    {bid.amountMon} MON
                  </p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {(bid.elapsedMs / 1000).toFixed(1)} sn
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quiet Collapsible Privacy Proof */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3">
        <button
          type="button"
          onClick={() => setShowProof((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-medium text-slate-500 transition hover:text-slate-900"
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Gizlilik kanıtını gör
          </span>
          <ChevronDown
            className={`h-4 w-4 transition-transform ${showProof ? 'rotate-180' : ''}`}
          />
        </button>

        {showProof && (
          <div className="mt-3 space-y-2.5 border-t border-slate-200/70 pt-3 text-xs text-slate-600">
            <p className="leading-relaxed">
              Kişisel cüzdan adresleri işlem geçmişinde görünmez; teklifler aracı üzerinden
              gizli bir etiketle iletilir.
            </p>
            <a
              href={explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
              {isMockHash ? 'Örnek kaydı aç (Demo)' : "Explorer'da doğrula"}
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

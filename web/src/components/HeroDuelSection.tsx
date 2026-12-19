import { useEffect, useRef, useState } from 'react';
import { Clock, EyeOff, Lock, Sparkles, Users } from 'lucide-react';
import type { AuctionSnapshot, SyndicateRecord } from '../types/initium';
import { formatMon, getMinNextBid, parseMon } from '../lib/mockEngine';

interface HeroDuelSectionProps {
  snapshot: AuctionSnapshot;
  onPlaceBid: (amountMon: string) => Promise<void>;
  onOpenSettlement: (syndicate?: SyndicateRecord | null) => void;
  busy: boolean;
}

function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function friendlyTag(raw: string | null | undefined): string {
  if (!raw) return 'Henüz teklif yok';
  return raw
    .replace(/ORTAK MÜHÜR/g, 'Ortak Grup')
    .replace(/GİZLİ MÜHÜR/g, 'Gizli Katılımcı')
    .replace(/·\s*2 Ortak/g, '(2 Kişi)');
}

export function HeroDuelSection({
  snapshot,
  onPlaceBid,
  onOpenSettlement,
  busy,
}: HeroDuelSectionProps) {
  const minNextBid = getMinNextBid(snapshot);
  const [bidInput, setBidInput] = useState<string>(formatMon(minNextBid));
  const [pricePulse, setPricePulse] = useState(false);
  const prevPriceRef = useRef(snapshot.highestBidMon);

  useEffect(() => {
    setBidInput(formatMon(minNextBid));
  }, [minNextBid]);

  useEffect(() => {
    if (prevPriceRef.current !== snapshot.highestBidMon) {
      setPricePulse(true);
      prevPriceRef.current = snapshot.highestBidMon;
      const t = window.setTimeout(() => setPricePulse(false), 500);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [snapshot.highestBidMon]);

  const isLive = snapshot.status === 'LIVE';
  const highestSyn = snapshot.syndicates.find(
    (s) => s.syndicateTag && s.syndicateTag === snapshot.highestBidderTag,
  );
  const leaderIsSyndicate = Boolean(
    highestSyn || (snapshot.highestBidderDisplay ?? '').includes('ORTAK MÜHÜR'),
  );

  const presets = [minNextBid, minNextBid + 0.05, minNextBid + 0.1];

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLive || busy) return;
    await onPlaceBid(bidInput);
  };

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Header: Product Title + Countdown */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">Açık Artırma</p>
          <h1 className="mt-0.5 font-display text-xl font-bold leading-snug tracking-tight text-slate-950">
            {snapshot.title}
          </h1>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
            isLive
              ? snapshot.remainingSec <= snapshot.antiSnipeWindowSec
                ? 'bg-amber-50 text-amber-800'
                : 'bg-slate-100 text-slate-800'
              : 'bg-slate-100 text-slate-500'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          {isLive ? formatCountdown(snapshot.remainingSec) : 'Bitti'}
        </span>
      </div>

      {/* Price Focal Point */}
      <div className="py-8 text-center">
        <p className="text-xs font-medium text-slate-500">Güncel En Yüksek Fiyat</p>
        <div className="mt-1.5 flex items-baseline justify-center gap-2">
          <span
            className={`font-display text-5xl font-bold tracking-tight text-slate-950 tabular-nums sm:text-6xl ${
              pricePulse ? 'animate-subtle-pop' : ''
            }`}
          >
            {snapshot.highestBidMon}
          </span>
          <span className="font-mono text-lg font-semibold text-slate-400">MON</span>
        </div>

        <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200/80">
          {leaderIsSyndicate ? (
            <Users className="h-3.5 w-3.5 text-monad-600" />
          ) : (
            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
          )}
          <span>
            Önde:{' '}
            <strong className="font-semibold text-slate-950">
              {friendlyTag(snapshot.highestBidderDisplay)}
            </strong>
          </span>
        </div>
      </div>

      {/* Ended Settlement Banner */}
      {!isLive && snapshot.bidCount > 0 && (
        <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
          <p className="flex items-center justify-center gap-1.5 text-sm font-bold text-emerald-950">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            {highestSyn ? 'Kazanan ortak grup belli oldu' : 'Kazanan belli oldu'}
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            {highestSyn
              ? highestSyn.revealed
                ? 'İletişim bilgileri karşılıklı paylaşıldı.'
                : 'Kazanan ortaklar şimdi birbirini görebilir.'
              : snapshot.claim.claimed
                ? 'Teslimat tamamlandı.'
                : 'Ürünü teslim almak için adresinizi girin.'}
          </p>
          <button
            type="button"
            onClick={() => onOpenSettlement(highestSyn ?? null)}
            className="mt-3 min-h-[46px] w-full rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            {highestSyn
              ? highestSyn.revealed
                ? 'Bilgileri Gör'
                : 'Ortağınla Tanış!'
              : snapshot.claim.claimed
                ? 'Detayları Gör'
                : 'Teslim Al'}
          </button>
        </div>
      )}

      {/* Quick Presets */}
      <div className="grid grid-cols-3 gap-2">
        {presets.map((val) => {
          const formatted = formatMon(val);
          const active = parseMon(bidInput).toFixed(2) === formatted;
          return (
            <button
              key={formatted}
              type="button"
              disabled={!isLive || busy}
              onClick={() => setBidInput(formatted)}
              className={`min-h-[42px] rounded-xl border font-mono text-xs font-semibold transition disabled:opacity-40 ${
                active
                  ? 'border-slate-950 bg-slate-950 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              {formatted} MON
            </button>
          );
        })}
      </div>

      {/* Main Bid Form */}
      <form onSubmit={handleSubmitBid} className="mt-3 space-y-2.5">
        <div className="relative">
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min={minNextBid}
            value={bidInput}
            onChange={(e) => setBidInput(e.target.value)}
            disabled={!isLive || busy}
            aria-label="Teklif tutarı"
            className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-4 pr-14 font-mono text-base font-bold text-slate-950 outline-none transition focus:border-slate-950 disabled:bg-slate-50 disabled:opacity-50"
            placeholder={formatMon(minNextBid)}
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-slate-400">
            MON
          </span>
        </div>

        <button
          type="submit"
          disabled={!isLive || busy || parseMon(bidInput) + 1e-9 < minNextBid}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Lock className="h-4 w-4" />
          Anonim Teklif Ver
        </button>
      </form>

      {!snapshot.allowSyndicate && (
        <p className="mt-4 text-center text-xs text-slate-400">
          Bu müzayedede ortak teklif kapalı.
        </p>
      )}
    </section>
  );
}

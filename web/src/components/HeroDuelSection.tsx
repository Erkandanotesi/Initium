import { useEffect, useRef, useState } from 'react';
import { Clock, Eye, EyeOff, Lock, RefreshCw, Sparkles, Users } from 'lucide-react';
import type { AuctionSnapshot, EphemeralIdentity, SyndicateRecord } from '../types/initium';
import { formatMon, getMinNextBid, parseMon } from '../lib/mockEngine';
import { MAX_PARTICIPANT_BUDGET_MON } from '../lib/budget';

interface HeroDuelSectionProps {
  snapshot: AuctionSnapshot;
  identity: EphemeralIdentity;
  remainingBudgetMon: number;
  availableForSingleBidMon: number;
  hideIdentity: boolean;
  onToggleHideIdentity: (next: boolean) => void;
  publicAlias: string;
  onChangePublicAlias: (next: string) => void;
  onRotateIdentity: () => void;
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
  identity,
  remainingBudgetMon,
  availableForSingleBidMon,
  hideIdentity,
  onToggleHideIdentity,
  publicAlias,
  onChangePublicAlias,
  onRotateIdentity,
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
  const bidNum = parseMon(bidInput);
  const exceedsBudget = bidNum > availableForSingleBidMon + 1e-9;
  const minExceedsBudget = minNextBid > availableForSingleBidMon + 1e-9;

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLive || busy || exceedsBudget) return;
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
      <div className="py-7 text-center">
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

      {/* Participant Budget Line */}
      {isLive && (
        <div className="mb-2.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
          <span>Tekil bütçen</span>
          <span className="font-mono font-semibold text-slate-900">
            {formatMon(remainingBudgetMon)} / {formatMon(MAX_PARTICIPANT_BUDGET_MON)} MON
          </span>
        </div>
      )}

      {/* Quick Presets */}
      <div className="grid grid-cols-3 gap-2">
        {presets.map((val) => {
          const formatted = formatMon(val);
          const active = parseMon(bidInput).toFixed(2) === formatted;
          const overCap = val > availableForSingleBidMon + 1e-9;
          return (
            <button
              key={formatted}
              type="button"
              disabled={!isLive || busy || overCap}
              onClick={() => setBidInput(formatted)}
              className={`min-h-[42px] rounded-xl border font-mono text-xs font-semibold transition disabled:opacity-40 ${
                active && !overCap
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
            max={availableForSingleBidMon}
            value={bidInput}
            onChange={(e) => setBidInput(e.target.value)}
            disabled={!isLive || busy}
            aria-label="Teklif tutarı"
            className={`h-12 w-full rounded-xl border bg-white pl-4 pr-14 font-mono text-base font-bold text-slate-950 outline-none transition disabled:bg-slate-50 disabled:opacity-50 ${
              exceedsBudget
                ? 'border-amber-400 focus:border-amber-500'
                : 'border-slate-300 focus:border-slate-950'
            }`}
            placeholder={formatMon(minNextBid)}
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-slate-400">
            MON
          </span>
        </div>

        {(exceedsBudget || minExceedsBudget) && isLive && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
            Tekil bütçe sınırın {formatMon(MAX_PARTICIPANT_BUDGET_MON)} MON — daha yüksek teklif
            için aşağıdan <strong>Ortak Teklif</strong> kurabilirsin.
          </p>
        )}

        <button
          type="submit"
          disabled={!isLive || busy || exceedsBudget || bidNum + 1e-9 < minNextBid}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {hideIdentity ? <Lock className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {hideIdentity ? 'Anonim Teklif Ver' : 'Teklif Ver'}
        </button>

        {/* Privacy Toggle Directly Under Bid Button */}
        <div className="rounded-2xl bg-slate-50 px-3.5 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                {hideIdentity ? (
                  <EyeOff className="h-3.5 w-3.5 text-monad-600" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-slate-500" />
                )}
                Kimliğimi gizle
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {hideIdentity
                  ? `Kimliğin gizli (${friendlyTag(identity.displayTag)})`
                  : 'Görünen adınla teklif verebilirsin'}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {hideIdentity && (
                <button
                  type="button"
                  onClick={onRotateIdentity}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
                  title="Yeni gizli etiket üret"
                >
                  <RefreshCw className="h-3 w-3" />
                  Yenile
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleHideIdentity(!hideIdentity)}
                role="switch"
                aria-checked={hideIdentity}
                aria-label="Kimliğimi gizle"
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition ${
                  hideIdentity ? 'bg-monad-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-sm transition ${
                    hideIdentity ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>

          {!hideIdentity && (
            <input
              type="text"
              value={publicAlias}
              onChange={(e) => onChangePublicAlias(e.target.value)}
              placeholder="Görünen adın (opsiyonel)"
              aria-label="Görünen adın"
              maxLength={32}
              className="mt-2.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-slate-900"
            />
          )}
        </div>
      </form>

      {!snapshot.allowSyndicate && (
        <p className="mt-4 text-center text-xs text-slate-400">
          Bu müzayedede ortak teklif kapalı.
        </p>
      )}
    </section>
  );
}

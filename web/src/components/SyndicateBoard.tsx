import { useState } from 'react';
import { EyeOff, Lock, Plus, Sparkles, UserPlus, Wallet } from 'lucide-react';
import type { AuctionSnapshot, EphemeralIdentity, SyndicateRecord } from '../types/initium';
import { formatMon, getMinNextBid, parseMon } from '../lib/mockEngine';
import { MAX_PARTICIPANT_BUDGET_MON } from '../lib/budget';
import { friendlyTag } from './HeroDuelSection';

interface SyndicateBoardProps {
  snapshot: AuctionSnapshot;
  identity: EphemeralIdentity;
  remainingBudgetMon: number;
  myOnChainTags: string[];
  onCreateListing: (creatorAmountMon: string, neededAmountMon: string) => Promise<void>;
  onJoinListing: (syndicateId: number) => Promise<void>;
  onPlaceSyndicateBid: (
    syndicateId: number,
    bidAmountMon: string,
    topUpMon: string,
  ) => Promise<void>;
  onOpenRevealModal: (syndicate: SyndicateRecord) => void;
  onOpenWithdrawModal: (syndicate: SyndicateRecord) => void;
  busy: boolean;
}

type SyndicateSubTab = 'open' | 'active' | 'create';

export function SyndicateBoard({
  snapshot,
  identity,
  remainingBudgetMon,
  myOnChainTags,
  onCreateListing,
  onJoinListing,
  onPlaceSyndicateBid,
  onOpenRevealModal,
  onOpenWithdrawModal,
  busy,
}: SyndicateBoardProps) {
  const [subTab, setSubTab] = useState<SyndicateSubTab>('open');
  const [creatorAmt, setCreatorAmt] = useState('0.20');
  const [neededAmt, setNeededAmt] = useState('0.25');
  const [jointBidInputs, setJointBidInputs] = useState<Record<number, string>>({});
  const [topUpInputs, setTopUpInputs] = useState<Record<number, string>>({});
  const [showTopUpFor, setShowTopUpFor] = useState<Record<number, boolean>>({});

  const openListings = snapshot.syndicates.filter((s) => s.status === 'OPEN_LISTING');
  const activeSyndicates = snapshot.syndicates.filter((s) => s.status !== 'OPEN_LISTING');

  const isLive = snapshot.status === 'LIVE';
  const minNextBid = getMinNextBid(snapshot);

  const previewCreator = parseMon(creatorAmt);
  const previewNeeded = parseMon(neededAmt);
  const previewTotal = previewCreator + previewNeeded;
  const previewCreatorPct =
    previewTotal > 0 ? Math.round((previewCreator / previewTotal) * 100) : 50;
  const previewPartnerPct = 100 - previewCreatorPct;

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.allowSyndicate || !isLive || busy) return;
    await onCreateListing(creatorAmt, neededAmt);
    setSubTab('open');
  };

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-950">Ortak Teklif</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Tek başına bütçen yetmiyorsa biriyle birleş. Sadece kazanırsanız birbirinizi
          görürsünüz.
        </p>
      </div>

      {!snapshot.allowSyndicate && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-900">
          <Lock className="h-4 w-4 shrink-0 text-amber-600" />
          <span>Ortaklık izni şu an kapalı.</span>
        </div>
      )}

      {/* 3-Tab Segmented Control */}
      <div className="mt-4 grid grid-cols-3 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setSubTab('open')}
          className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition ${
            subTab === 'open' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'
          }`}
        >
          Ortak Ara ({openListings.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('active')}
          className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition ${
            subTab === 'active' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'
          }`}
        >
          Aktif ({activeSyndicates.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('create')}
          className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition ${
            subTab === 'create' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          İlan Aç
        </button>
      </div>

      <div className="mt-4">
        {/* OPEN LISTINGS */}
        {subTab === 'open' && (
          <div className="space-y-3">
            {openListings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Şu an ortak arayan ilan yok.
              </div>
            ) : (
              openListings.map((listing) => {
                const creatorLower = listing.creatorTag.trim().toLowerCase();
                const isMine =
                  creatorLower === identity.bidderTag.trim().toLowerCase() ||
                  myOnChainTags.includes(creatorLower);
                const overBudget = parseMon(listing.neededAmountMon) > remainingBudgetMon + 1e-9;
                return (
                  <div
                    key={listing.syndicateId}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <p className="text-sm leading-snug text-slate-700">
                      <strong className="font-semibold text-slate-950">
                        {friendlyTag(listing.creatorDisplayTag)}
                      </strong>{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {listing.creatorAmountMon} MON
                      </span>{' '}
                      koydu,{' '}
                      <span className="font-mono font-semibold text-monad-600">
                        {listing.neededAmountMon} MON
                      </span>{' '}
                      ortak arıyor.
                    </p>

                    <div className="mt-3">
                      <div className="flex justify-between text-[11px] font-medium text-slate-500">
                        <span>Kurucu %{listing.creatorSharePct}</span>
                        <span>Ortak %{listing.partnerSharePct}</span>
                      </div>
                      <div className="mt-1 flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full bg-slate-900"
                          style={{ width: `${listing.creatorSharePct}%` }}
                        />
                        <div
                          className="h-full bg-monad-500"
                          style={{ width: `${listing.partnerSharePct}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onJoinListing(listing.syndicateId);
                          setSubTab('active');
                        }}
                        disabled={!snapshot.allowSyndicate || !isLive || busy || isMine || overBudget}
                        className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-monad-600 px-4 text-sm font-semibold text-white transition hover:bg-monad-500 disabled:opacity-45"
                      >
                        <UserPlus className="h-4 w-4" />
                        {isMine
                          ? 'Senin ilanın'
                          : overBudget
                            ? 'Bütçen yetersiz'
                            : 'Ortak Ol'}
                      </button>
                      {isMine && (
                        <button
                          type="button"
                          onClick={() => onOpenWithdrawModal(listing)}
                          className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600"
                        >
                          İptal
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ACTIVE SYNDICATES */}
        {subTab === 'active' && (
          <div className="space-y-3">
            {activeSyndicates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Henüz aktif ortak grup yok.
              </div>
            ) : (
              activeSyndicates.map((syn) => {
                const isWinner =
                  syn.status === 'WON' ||
                  syn.status === 'WON_PARTIAL_REVEAL' ||
                  syn.status === 'WON_REVEALED' ||
                  (!isLive &&
                    Boolean(syn.syndicateTag && syn.syndicateTag === snapshot.highestBidderTag));
                const isLeading = isLive && syn.status === 'ACTIVE_LEADING';
                const isWithdrawn = syn.status === 'WITHDRAWN';
                const isLostOrCancelled =
                  syn.status === 'CANCELLED' ||
                  isWithdrawn ||
                  (!isLive && !isWinner && Boolean(syn.syndicateTag));
                const poolNum = parseMon(syn.totalPoolMon);
                const defaultBidVal =
                  jointBidInputs[syn.syndicateId] ??
                  formatMon(poolNum >= minNextBid ? poolNum : minNextBid);
                const topUpVal = topUpInputs[syn.syndicateId] ?? '';
                const showTopUp = Boolean(showTopUpFor[syn.syndicateId]);

                return (
                  <div
                    key={syn.syndicateId}
                    className={`rounded-2xl border p-4 ${
                      isWinner
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-950">
                        {friendlyTag(syn.displayTag)} (2 Kişi)
                      </span>
                      {isLeading && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Önde
                        </span>
                      )}
                      {isWinner && (
                        <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          Kazandı
                        </span>
                      )}
                      {syn.status === 'ACTIVE_OUTBID' && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          Geçildi
                        </span>
                      )}
                      {!isLive && !isWinner && (
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {syn.status === 'CANCELLED'
                            ? 'İptal'
                            : isWithdrawn
                              ? 'İade edildi'
                              : 'Kaybetti'}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-xs text-slate-500">Toplam Havuz</span>
                      <span className="font-mono text-xl font-bold text-slate-950">
                        {syn.totalPoolMon} MON
                      </span>
                    </div>

                    {!syn.revealed && syn.status !== 'CANCELLED' && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                        <EyeOff className="h-3.5 w-3.5 shrink-0" />
                        {isLostOrCancelled
                          ? 'Kimlikler açılmadı.'
                          : 'Ortaklar birbirini görmüyor.'}
                      </p>
                    )}

                    {isLive && syn.status !== 'CANCELLED' && (
                      <div className="mt-3 space-y-2.5 border-t border-slate-200/80 pt-3">
                        <div className="relative">
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min={minNextBid}
                            value={defaultBidVal}
                            onChange={(e) =>
                              setJointBidInputs((prev) => ({
                                ...prev,
                                [syn.syndicateId]: e.target.value,
                              }))
                            }
                            aria-label="Ortak teklif tutarı"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-14 font-mono text-sm font-bold text-slate-950 outline-none focus:border-slate-950"
                          />
                          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-slate-400">
                            MON
                          </span>
                        </div>

                        {showTopUp ? (
                          <div className="relative">
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min="0"
                              max={remainingBudgetMon}
                              placeholder={`Havuza ekle (max ${formatMon(remainingBudgetMon)} MON)`}
                              value={topUpVal}
                              onChange={(e) =>
                                setTopUpInputs((prev) => ({
                                  ...prev,
                                  [syn.syndicateId]: e.target.value,
                                }))
                              }
                              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-950 outline-none focus:border-slate-950"
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setShowTopUpFor((prev) => ({ ...prev, [syn.syndicateId]: true }))
                            }
                            className="text-xs font-medium text-slate-500 hover:text-slate-900"
                          >
                            + Havuza ekle
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onPlaceSyndicateBid(syn.syndicateId, defaultBidVal, topUpVal)
                          }
                          className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-45"
                        >
                          Birlikte Teklif Ver
                        </button>
                      </div>
                    )}

                    {isWinner && (
                      <button
                        type="button"
                        onClick={() => onOpenRevealModal(syn)}
                        className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        <Sparkles className="h-4 w-4" />
                        {syn.revealed ? 'Bilgileri Gör' : 'Ortağınla Tanış!'}
                      </button>
                    )}

                    {isLostOrCancelled && syn.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={() => onOpenWithdrawModal(syn)}
                        disabled={isWithdrawn || Boolean(syn.creatorWithdrawn && syn.partnerWithdrawn)}
                        className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 disabled:opacity-50"
                      >
                        <Wallet className="h-4 w-4" />
                        {isWithdrawn || syn.creatorWithdrawn || syn.partnerWithdrawn
                          ? 'İade tamamlandı'
                          : 'Payını Geri Al'}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* CREATE LISTING */}
        {subTab === 'create' && (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Benim Payım (max {formatMon(remainingBudgetMon)})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max={remainingBudgetMon}
                  value={creatorAmt}
                  onChange={(e) => setCreatorAmt(e.target.value)}
                  disabled={!snapshot.allowSyndicate || !isLive || busy}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-base font-bold text-slate-950 outline-none focus:border-slate-950 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Aradığım Pay (max {formatMon(MAX_PARTICIPANT_BUDGET_MON)})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max={MAX_PARTICIPANT_BUDGET_MON}
                  value={neededAmt}
                  onChange={(e) => setNeededAmt(e.target.value)}
                  disabled={!snapshot.allowSyndicate || !isLive || busy}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-base font-bold text-slate-950 outline-none focus:border-slate-950 disabled:bg-slate-50"
                />
              </div>
            </div>

            {previewCreator > remainingBudgetMon + 1e-9 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                Kendi payın kalan bütçeni ({formatMon(remainingBudgetMon)} MON) aşamaz.
              </p>
            )}

            <div className="rounded-xl bg-slate-50 p-3.5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Toplam</span>
                <span className="font-mono font-bold text-slate-950">
                  {formatMon(previewTotal)} MON
                </span>
              </div>
              <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-slate-900 transition-all"
                  style={{ width: `${previewCreatorPct}%` }}
                />
                <div
                  className="h-full bg-monad-500 transition-all"
                  style={{ width: `${previewPartnerPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] font-medium text-slate-500">
                <span>Sen %{previewCreatorPct}</span>
                <span>Ortak %{previewPartnerPct}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={
                !snapshot.allowSyndicate ||
                !isLive ||
                busy ||
                previewCreator <= 0 ||
                previewNeeded <= 0 ||
                previewCreator > remainingBudgetMon + 1e-9 ||
                previewNeeded > MAX_PARTICIPANT_BUDGET_MON + 1e-9
              }
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-45"
            >
              İlanı Yayınla
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

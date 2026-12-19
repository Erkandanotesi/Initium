import { useState } from 'react';
import { CheckCircle2, EyeOff, Sparkles, Users, Wallet, X } from 'lucide-react';
import type { AuctionSnapshot, SyndicateRecord } from '../types/initium';
import { formatMon, parseMon } from '../lib/mockEngine';

export type SettlementModalMode = 'reveal' | 'claim-single' | 'withdraw';

interface SettlementAndRevealModalProps {
  open: boolean;
  mode: SettlementModalMode;
  snapshot: AuctionSnapshot;
  syndicate: SyndicateRecord | null;
  onClose: () => void;
  onRevealSyndicate: (
    syndicateId: number,
    revealAddr: string,
    contactNote: string,
  ) => Promise<void>;
  onClaimSingle: (recipient: string) => Promise<void>;
  onWithdrawSyndicate: (syndicateId: number, recipient: string) => Promise<void>;
  busy: boolean;
}

export function SettlementAndRevealModal({
  open,
  mode,
  snapshot,
  syndicate,
  onClose,
  onRevealSyndicate,
  onClaimSingle,
  onWithdrawSyndicate,
  busy,
}: SettlementAndRevealModalProps) {
  const [revealAddr, setRevealAddr] = useState('0x70997970C51812dc3A010C7d01b50e0d17dc79C8');
  const [contactNote, setContactNote] = useState('@initium_ortak · Teslimat onayı');
  const [recipientAddr, setRecipientAddr] = useState('0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC');

  if (!open) return null;

  const surplusMon =
    syndicate && mode === 'reveal'
      ? Math.max(0, parseMon(syndicate.totalPoolMon) - parseMon(snapshot.highestBidMon))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="pb-safe relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />

        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          aria-label="Kapat"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Winning Syndicate */}
        {mode === 'reveal' && syndicate && (
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
              Kazandınız
            </span>
            <h3 className="mt-2.5 font-display text-xl font-bold text-slate-950">
              Ortağınla Tanış!
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Tebrikler! Teslimat ve ortaklık için iletişim bilginizi karşılıklı paylaşın.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center">
              <div>
                <p className="text-[10px] font-medium text-slate-500">Fiyat</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-slate-950">
                  {snapshot.highestBidMon}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium text-slate-500">Pay</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-monad-600">
                  %{syndicate.creatorSharePct}/%{syndicate.partnerSharePct}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium text-slate-500">Artan</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-emerald-700">
                  {formatMon(surplusMon)}
                </p>
              </div>
            </div>

            {(syndicate.creatorReveal || syndicate.partnerReveal) && (
              <div className="mt-4 space-y-2.5">
                {syndicate.creatorReveal && (
                  <div className="rounded-2xl bg-slate-50 p-3.5">
                    <div className="flex justify-between text-xs font-semibold text-slate-500">
                      <span>Kurucu</span>
                      <span className="text-slate-900">%{syndicate.creatorSharePct}</span>
                    </div>
                    <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-950">
                      {syndicate.creatorReveal.revealAddr}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {syndicate.creatorReveal.contactNote}
                    </p>
                  </div>
                )}

                {syndicate.partnerReveal && (
                  <div className="rounded-2xl bg-slate-50 p-3.5">
                    <div className="flex justify-between text-xs font-semibold text-slate-500">
                      <span>Ortak</span>
                      <span className="text-monad-600">%{syndicate.partnerSharePct}</span>
                    </div>
                    <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-950">
                      {syndicate.partnerReveal.revealAddr}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {syndicate.partnerReveal.contactNote}
                    </p>
                  </div>
                )}

                {syndicate.revealed && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-2 min-h-[48px] w-full rounded-xl bg-slate-950 text-sm font-semibold text-white"
                  >
                    Kapat
                  </button>
                )}
              </div>
            )}

            {!syndicate.revealed && (
              <form
                className="mt-4 space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onRevealSyndicate(syndicate.syndicateId, revealAddr, contactNote);
                }}
              >
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {syndicate.creatorReveal ? 'Ortağın Teslimat Adresi' : 'Teslimat Adresi'}
                  </label>
                  <input
                    type="text"
                    required
                    value={revealAddr}
                    onChange={(e) => setRevealAddr(e.target.value)}
                    className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-xs text-slate-950 outline-none focus:border-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    İletişim Notu
                  </label>
                  <input
                    type="text"
                    required
                    value={contactNote}
                    onChange={(e) => setContactNote(e.target.value)}
                    className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-xs text-slate-950 outline-none focus:border-slate-950"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Users className="h-4 w-4" />
                  {busy ? 'Kaydediliyor...' : 'Bilgileri Paylaş'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Single Winner */}
        {mode === 'claim-single' && (
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Kazandınız
            </span>
            <h3 className="mt-2.5 font-display text-xl font-bold text-slate-950">Teslim Al</h3>
            <p className="mt-1 text-xs text-slate-600">
              Ürünü almak istediğiniz adresi yazın.
            </p>

            {snapshot.claim.claimed ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-2xl bg-emerald-50 p-4 text-xs text-emerald-900">
                  <p className="font-semibold">Teslimat tamamlandı.</p>
                  <p className="mt-1 break-all font-mono">{snapshot.claim.recipientAddress}</p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] w-full rounded-xl bg-slate-950 text-sm font-semibold text-white"
                >
                  Kapat
                </button>
              </div>
            ) : (
              <form
                className="mt-4 space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onClaimSingle(recipientAddr);
                }}
              >
                <input
                  type="text"
                  required
                  value={recipientAddr}
                  onChange={(e) => setRecipientAddr(e.target.value)}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-xs text-slate-950 outline-none focus:border-slate-950"
                  placeholder="Alıcı adresi"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[48px] w-full rounded-xl bg-slate-950 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {busy ? 'Gönderiliyor...' : 'Teslim Al'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Anonymous Refund */}
        {mode === 'withdraw' && syndicate && (
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
              <EyeOff className="h-3.5 w-3.5" />
              Anonim İade
            </span>
            <h3 className="mt-2.5 font-display text-xl font-bold text-slate-950">
              Payını Geri Al
            </h3>
            <p className="mt-2 rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-600">
              Kimlikler hiç açılmadı. Payınız seçtiğiniz adrese güvenle iade edilir.
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                await onWithdrawSyndicate(syndicate.syndicateId, recipientAddr);
              }}
            >
              <input
                type="text"
                required
                value={recipientAddr}
                onChange={(e) => setRecipientAddr(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-xs text-slate-950 outline-none focus:border-slate-950"
                placeholder="İade adresi"
              />
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Wallet className="h-4 w-4" />
                {busy ? 'İade ediliyor...' : 'Payımı Geri Al'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

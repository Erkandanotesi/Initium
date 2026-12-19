import { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Clock,
  Copy,
  Eye,
  Lock,
  RefreshCw,
  RotateCcw,
  Square,
  Wallet,
} from 'lucide-react';
import type { AuctionSnapshot, CreateAuctionInput } from '../types/initium';
import { shortAddress } from '../lib/ephemeralWallet';

interface HostPanelProps {
  snapshot: AuctionSnapshot;
  unlocked: boolean;
  walletBalanceMon: string | null;
  walletAddress: string;
  balanceLoading: boolean;
  onRefreshBalance: () => void;
  onUnlock: (key: string) => boolean;
  onLock: () => void;
  onCreateAuction: (input: CreateAuctionInput) => Promise<void>;
  onToggleAllowSyndicate: (next: boolean) => void;
  autoBotsEnabled: boolean;
  onToggleAutoBots: (next: boolean) => void;
  botIdleSec: number;
  onChangeBotIdleSec: (sec: number) => void;
  botStatusText: string | null;
  onEndAuctionNow: () => void;
  onResetDemo: () => void;
  onOpenBidderView: () => void;
  busy: boolean;
}

const DURATION_OPTIONS = [
  { label: '30 sn', value: 30 },
  { label: '60 sn', value: 60 },
  { label: '120 sn', value: 120 },
  { label: '300 sn', value: 300 },
];

function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HostPanel({
  snapshot,
  unlocked,
  walletBalanceMon,
  walletAddress,
  balanceLoading,
  onRefreshBalance,
  onUnlock,
  onLock,
  onCreateAuction,
  onToggleAllowSyndicate,
  autoBotsEnabled,
  onToggleAutoBots,
  botIdleSec,
  onChangeBotIdleSec,
  botStatusText,
  onEndAuctionNow,
  onResetDemo,
  onOpenBidderView,
  busy,
}: HostPanelProps) {
  const [keyInput, setKeyInput] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [title, setTitle] = useState('Nadir Genesis Sanat Eseri #02');
  const [startPriceMon, setStartPriceMon] = useState('0.05');
  const [minIncrementMon, setMinIncrementMon] = useState('0.02');
  const [durationSec, setDurationSec] = useState(120);
  const [allowSyndicate, setAllowSyndicate] = useState(true);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onUnlock(keyInput.trim());
    if (ok) {
      setKeyError(null);
      setKeyInput('');
    } else {
      setKeyError('Yönetici anahtarı hatalı.');
    }
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateAuction({
      title: title.trim() || 'Yeni Müzayede',
      startPriceMon,
      minIncrementMon,
      durationSec,
      antiSnipeWindowSec: 10,
      allowSyndicate,
    });
  };

  if (!unlocked) {
    return (
      <section className="mx-auto max-w-sm rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-900">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-slate-950">Yönetici Girişi</h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Açık artırma başlatmak ve yönetmek için yönetici anahtarınızı girin.
        </p>

        <form onSubmit={handleLogin} className="mt-5 space-y-3">
          <input
            type="password"
            value={keyInput}
            onChange={(e) => {
              setKeyInput(e.target.value);
              if (keyError) setKeyError(null);
            }}
            placeholder="Yönetici anahtarı"
            aria-label="Yönetici anahtarı"
            required
            className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-950 outline-none transition focus:border-slate-950"
          />
          {keyError && <p className="text-xs font-medium text-red-600">{keyError}</p>}
          <button
            type="submit"
            className="h-12 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Giriş Yap
          </button>
        </form>

        <button
          type="button"
          onClick={onOpenBidderView}
          className="mt-5 inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Katılımcı ekranına dön
        </button>
      </section>
    );
  }

  const isLive = snapshot.status === 'LIVE';
  const isRealLiveMode = snapshot.mode === 'live';

  return (
    <div className="space-y-4">
      {/* Wallet MON Balance Card */}
      <section className="flex items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-900">
            <Wallet className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500">Cüzdan Bakiyesi</p>
            <p className="font-display text-xl font-bold text-slate-950 tabular-nums">
              {walletBalanceMon !== null ? (
                <>
                  {walletBalanceMon}{' '}
                  <span className="font-mono text-xs font-semibold text-slate-400">MON</span>
                </>
              ) : (
                <span className="text-sm font-medium text-slate-400">
                  {balanceLoading ? 'Yükleniyor...' : 'Okunamadı'}
                </span>
              )}
            </p>
            {walletAddress && (
              <p className="truncate font-mono text-[10px] text-slate-400">
                {shortAddress(walletAddress, 6, 4)}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onRefreshBalance}
          disabled={balanceLoading}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          title="Bakiyeyi yenile"
          aria-label="Bakiyeyi yenile"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${balanceLoading ? 'animate-spin' : ''}`} />
        </button>
      </section>

      {/* Start New Auction Form (FIRST for clear workflow) */}
      <form
        onSubmit={handleCreateSubmit}
        className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <h1 className="font-display text-lg font-bold text-slate-950">
          Yeni Açık Artırma Başlat
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Başlattığınız açık artırma katılımcı ekranında otomatik görünür.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Eser Adı</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-950 outline-none focus:border-slate-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Başlangıç (MON)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={startPriceMon}
                onChange={(e) => setStartPriceMon(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-slate-950 outline-none focus:border-slate-950"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Min Artış (MON)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={minIncrementMon}
                onChange={(e) => setMinIncrementMon(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-slate-950 outline-none focus:border-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Süre</label>
            <div className="grid grid-cols-4 gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDurationSec(opt.value)}
                  className={`min-h-[40px] rounded-xl border text-xs font-semibold transition ${
                    durationSec === opt.value
                      ? 'border-slate-950 bg-slate-950 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">Ortaklık izni</p>
              <p className="text-[11px] text-slate-500">Katılımcılar ortak teklif verebilsin</p>
            </div>
            <button
              type="button"
              onClick={() => setAllowSyndicate((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition ${
                allowSyndicate ? 'bg-monad-600' : 'bg-slate-300'
              }`}
              aria-label="Ortaklık iznini değiştir"
            >
              <span
                className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-sm transition ${
                  allowSyndicate ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="h-12 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-45"
          >
            {busy ? 'Başlatılıyor...' : 'Açık Artırmayı Başlat'}
          </button>
        </div>
      </form>

      {/* Active Auction Control Card */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Aktif Müzayede #{snapshot.auctionId} · {isLive ? 'Devam ediyor' : 'Bitti'}
            </p>
            <h2 className="mt-0.5 truncate font-display text-lg font-bold text-slate-950">
              {snapshot.title}
            </h2>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {isLive ? formatCountdown(snapshot.remainingSec) : 'Bitti'}
          </span>
        </div>

        <div className="mt-4 flex items-baseline justify-between rounded-2xl bg-slate-50 px-4 py-3.5">
          <div>
            <p className="text-[11px] font-medium text-slate-500">En Yüksek Teklif</p>
            <p className="font-display text-3xl font-bold text-slate-950 tabular-nums">
              {snapshot.highestBidMon}{' '}
              <span className="font-mono text-sm font-semibold text-slate-400">MON</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-medium text-slate-500">Toplam</p>
            <p className="font-mono text-lg font-bold text-slate-900">{snapshot.bidCount} teklif</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Kopyalandı
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Linki Kopyala
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBidderView}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
            Katılımcı Ekranı
          </button>
        </div>

        {/* 2-Bot Idle Auto-Bidder & Auto-Partnership Control */}
        <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  autoBotsEnabled
                    ? 'bg-monad-600 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                <Bot className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-950">Otomatik Test Botları (2 Bot)</p>
                <p className="text-[11px] text-slate-500">
                  {autoBotsEnabled ? `Aktif · ${botIdleSec} sn bekleme` : 'Kapalı'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleAutoBots(!autoBotsEnabled)}
              role="switch"
              aria-checked={autoBotsEnabled}
              aria-label="Otomatik test botlarını aç/kapat"
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition ${
                autoBotsEnabled ? 'bg-monad-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-sm transition ${
                  autoBotsEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {[6, 10, 15].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onChangeBotIdleSec(sec)}
                className={`min-h-[34px] rounded-lg border text-[11px] font-semibold transition ${
                  botIdleSec === sec
                    ? 'border-slate-950 bg-slate-950 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                {sec} sn
              </button>
            ))}
          </div>

          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
            Belirtilen süre teklif gelmezse 2 test botu (her biri 0.50 MON bütçeli) teklifi
            artırır; paraları tek başına yetmezse aralarında ortaklık kurar.
          </p>

          {botStatusText && (
            <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-medium text-monad-600 ring-1 ring-slate-200">
              {botStatusText}
            </p>
          )}
        </div>

        {/* Mock-only end/reset controls */}
        {!isRealLiveMode && (
          <div className="mt-3">
            {isLive ? (
              <button
                type="button"
                onClick={onEndAuctionNow}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Müzayedeyi Bitir
              </button>
            ) : (
              <button
                type="button"
                onClick={onResetDemo}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Demoyu Sıfırla
              </button>
            )}
          </div>
        )}

        {/* Quick syndicate toggle for active mock auction */}
        {!isRealLiveMode && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
            <span className="text-xs font-medium text-slate-600">
              Mevcut müzayedede ortaklık izni
            </span>
            <button
              type="button"
              onClick={() => onToggleAllowSyndicate(!snapshot.allowSyndicate)}
              className="flex items-center gap-2 text-xs font-semibold text-slate-900"
            >
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition ${
                  snapshot.allowSyndicate ? 'bg-monad-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow-sm transition ${
                    snapshot.allowSyndicate ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>{snapshot.allowSyndicate ? 'Açık' : 'Kapalı'}</span>
            </button>
          </div>
        )}
      </section>

      <div className="text-center">
        <button
          type="button"
          onClick={onLock}
          className="text-xs font-medium text-slate-400 transition hover:text-slate-700"
        >
          Yönetici oturumunu kilitle
        </button>
      </div>
    </div>
  );
}

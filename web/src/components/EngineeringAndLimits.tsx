import {
  Cpu,
  Layers,
  KeyRound,
  AlertCircle,
  Compass,
  ExternalLink,
  Bot,
  PackageCheck,
  TrendingUp,
} from 'lucide-react';
import type { HealthResponse } from '../types/mizan';
import {
  DEPLOYMENTS,
  getExplorerAddressUrl,
  isPlaceholderHash,
  shortHash,
} from '../lib/api';

interface EngineeringAndLimitsProps {
  health: HealthResponse | null;
}

export function EngineeringAndLimits({ health }: EngineeringAndLimitsProps) {
  const contractAddress =
    (health?.contractAddress && !isPlaceholderHash(health.contractAddress)
      ? health.contractAddress
      : null) ??
    (DEPLOYMENTS.mizanOracle && !isPlaceholderHash(DEPLOYMENTS.mizanOracle)
      ? DEPLOYMENTS.mizanOracle
      : null);

  const explorerBaseUrl = DEPLOYMENTS.explorerBaseUrl;
  const contractUrl = getExplorerAddressUrl(explorerBaseUrl, contractAddress);

  return (
    <div className="space-y-4">
      {/* Ecosystem Users Strip (1:05 - 1:20 Video Scene) */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-obsidian-700/80 bg-obsidian-900/90 p-4">
          <div className="flex items-center gap-2 text-monad-300">
            <Bot className="h-4 w-4" />
            <span className="font-mono text-xs font-bold uppercase">AI Ajanları · Monad API Hub</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Otonom ajanlar tek <code className="font-mono text-white">$0,01</code>{' '}
            <code className="font-mono text-monad-300">HTTP 402</code> çağrısıyla çıktı doğrulama ve
            mikro-hakem kararı alır.
          </p>
        </div>

        <div className="rounded-2xl border border-obsidian-700/80 bg-obsidian-900/90 p-4">
          <div className="flex items-center gap-2 text-emerald-300">
            <PackageCheck className="h-4 w-4" />
            <span className="font-mono text-xs font-bold uppercase">Mikro-Escrow · MONOSFER</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Kurye, freelancer ve küçük teslimat ihtilaflarında saatler beklemeden{' '}
            <strong className="text-white">6 saniyede</strong> tarafsız on-chain çözüm.
          </p>
        </div>

        <div className="rounded-2xl border border-obsidian-700/80 bg-obsidian-900/90 p-4">
          <div className="flex items-center gap-2 text-amber-300">
            <TrendingUp className="h-4 w-4" />
            <span className="font-mono text-xs font-bold uppercase">
              Tahmin Piyasaları · FlyNads / Tribün
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Sonucu tek imzalı merkezî operatöre bırakmadan kör taahhüt + slashing ile güvenilir
            sonuçlandırma.
          </p>
        </div>
      </section>

      {/* 3 Technically Accurate Monad Engineering Badges */}
      <section className="rounded-2xl border border-obsidian-700/90 bg-obsidian-900/95 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-white">
            Monad Mühendislik Mimarisi & Doğrulanmış Primitifler
          </h3>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-0.5 text-slate-300">
              eth_sendRawTransactionSync (~600ms finality)
            </span>
            {contractAddress && contractUrl ? (
              <a
                href={contractUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-300 transition hover:bg-emerald-500/25"
              >
                <span>MizanOracle.sol: {shortHash(contractAddress, 8, 6)}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                MizanOracle.sol: Testnet 10143 Deploy Bekleniyor
              </span>
            )}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-monad-500/35 bg-obsidian-950/90 p-3.5">
            <div className="flex items-center gap-2 text-monad-300">
              <Cpu className="h-4 w-4" />
              <span className="font-mono text-xs font-bold">
                OCC İzole Slot (ortak sayaç yok)
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Her hakem yalnızca kendi <code className="font-mono text-slate-200">commits[roundId][juror]</code>{' '}
              slotuna yazar; <code className="font-mono text-slate-200">commit()</code> sırasında ortak sayaç
              güncellenmez, böylece paralel taahhütlerde OCC çakışması oluşmaz.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-500/35 bg-obsidian-950/90 p-3.5">
            <div className="flex items-center gap-2 text-emerald-300">
              <Layers className="h-4 w-4" />
              <span className="font-mono text-xs font-bold">MIP-8 Paketli Round Struct</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              <code className="font-mono text-slate-200">Round</code> struct alanları (
              <code className="font-mono text-slate-200">commitEndBlock</code>,{' '}
              <code className="font-mono text-slate-200">revealEndBlock</code>,{' '}
              <code className="font-mono text-slate-200">stakeAmount</code>, oylar) bitişik slotlara
              paketli olduğu için aynı 4KB disk sayfasında düşük gas ile okunur.
            </p>
          </div>

          <div className="rounded-xl border border-sky-500/35 bg-obsidian-950/90 p-3.5">
            <div className="flex items-center gap-2 text-sky-300">
              <KeyRound className="h-4 w-4" />
              <span className="font-mono text-xs font-bold">
                Deterministik EIP-712 Salt (Obscura korumalı)
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Gizli <code className="font-mono text-slate-200">salt</code> tarayıcı{' '}
              <code className="font-mono text-slate-200">localStorage</code>’ında tutulmaz;{' '}
              <code className="font-mono text-slate-200">keccak256(eip712Sig)</code> ile yeniden
              türetilir, tarayıcı silinse de stake asla kilitlenmez.
            </p>
          </div>
        </div>
      </section>

      {/* Honest v1 Limitations & v2 Roadmap Box (Gate 3 Honest Pitch) */}
      <section className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-950/20 via-obsidian-900 to-obsidian-900 p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-2 text-amber-300">
              <AlertCircle className="h-4 w-4" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                Dürüst v1 Sınırları (Gate 3 · Honest Pitch)
              </h3>
            </div>
            <ul className="mt-2.5 grid grid-cols-1 gap-2 text-xs text-slate-300 sm:grid-cols-2">
              <li className="rounded-lg border border-obsidian-700/80 bg-obsidian-950/75 px-3 py-2">
                <strong className="text-white">İkili (Binary) Kapsam:</strong> v1 yalnızca{' '}
                <code className="font-mono text-amber-200">EVET / HAYIR</code> veya{' '}
                <code className="font-mono text-amber-200">A / B</code> anlaşmazlıkları çözer.
              </li>
              <li className="rounded-lg border border-obsidian-700/80 bg-obsidian-950/75 px-3 py-2">
                <strong className="text-white">Açık Hakem Havuzu:</strong> v1’de VRF rastgele komite
                seçimi henüz yoktur; isteyen cüzdan stake yatırıp katılır.
              </li>
              <li className="rounded-lg border border-obsidian-700/80 bg-obsidian-950/75 px-3 py-2 sm:col-span-2">
                <strong className="text-white">Mikro-Tutar Ekonomik Sınırı:</strong> Güvenlik{' '}
                <code className="font-mono text-amber-200">disputeValue &lt; totalJurorStake</code>{' '}
                (örn. <code className="font-mono text-white">$0,01 – $10</code>) aralığında geçerlidir;
                yüksek değerli kararlar v2 komite seçimi gerektirir.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-monad-500/35 bg-obsidian-950/85 p-4 lg:col-span-5">
            <div className="flex items-center gap-2 text-monad-300">
              <Compass className="h-4 w-4" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                v2 Yol Haritası
              </h3>
            </div>
            <ul className="mt-2.5 space-y-2 text-xs text-slate-300">
              <li>
                • <strong className="text-white">VRF Rastgele Komite Seçimi:</strong> Sybil dirençli
                alt-komite ataması ve itibar ağırlıklı stake.
              </li>
              <li>
                • <strong className="text-white">Monad Scheduled Transactions (Slayt 46):</strong>{' '}
                Keeper gerektirmeyen, <code className="font-mono text-monad-300">revealEndBlock</code>{' '}
                sonrası otomatik <code className="font-mono text-monad-300">settle()</code> yürütümü.
              </li>
              <li>
                • <strong className="text-white">Ön-Yatırımlı Vault Slotları:</strong> Native MON
                bakiyesi okumasını izole ederek 50+ hakemde tam paralel ölçekleme.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

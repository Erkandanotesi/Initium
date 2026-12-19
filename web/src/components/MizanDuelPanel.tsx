import {
  Play,
  RotateCcw,
  Lock,
  Eye,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { AppMode, JurorState, RoundState } from '../types/mizan';
import { getExplorerTxUrl, isPlaceholderHash, shortHash } from '../lib/api';

interface MizanDuelPanelProps {
  round: RoundState;
  mode: AppMode;
  isRunning: boolean;
  displayElapsedMs?: number;
  errorMessage: string | null;
  onStart: () => void;
  onReset: () => void;
}

const PHASE_STEPS = [
  { key: 'COMMIT', label: '1. COMMIT', sub: '8 blok · keccak256 mühür' },
  { key: 'REVEAL', label: '2. REVEAL', sub: '8 blok · EIP-712 salt' },
  { key: 'SETTLED', label: '3. SETTLED', sub: '1 blok · slashing & ödül' },
] as const;

function getPhaseIndex(phase: RoundState['phase']): number {
  if (phase === 'COMMIT') return 0;
  if (phase === 'REVEAL') return 1;
  if (phase === 'SETTLED') return 2;
  return -1;
}

function TxPill({
  label,
  hash,
  explorerBaseUrl,
}: {
  label: string;
  hash: string | null;
  explorerBaseUrl: string;
}) {
  if (!hash) {
    return (
      <span className="rounded border border-obsidian-700/70 bg-obsidian-950/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
        {label}: —
      </span>
    );
  }
  const url = getExplorerTxUrl(explorerBaseUrl, hash);
  const placeholder = isPlaceholderHash(hash);

  return (
    <a
      href={url ?? '#'}
      target="_blank"
      rel="noreferrer"
      title={
        placeholder
          ? `${label} (Mock tx: ${hash} — Canlı testnet entegrasyonunda gerçek hash ile güncellenir)`
          : `Monad Testnet Explorer'da aç: ${hash}`
      }
      className="inline-flex items-center gap-1 rounded border border-obsidian-700 bg-obsidian-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 transition hover:border-monad-400 hover:text-monad-300"
    >
      <span>{label}</span>
      <ExternalLink className="h-2.5 w-2.5" />
    </a>
  );
}

function JurorCard({
  juror,
  optionA,
  optionB,
  explorerBaseUrl,
}: {
  juror: JurorState;
  optionA: string;
  optionB: string;
  explorerBaseUrl: string;
}) {
  const isWon = juror.status === 'WON';
  const isSlashed = juror.status === 'SLASHED';
  const isCommitted = juror.status === 'COMMITTED';
  const isRevealed = juror.status === 'REVEALED';

  const cardStyle = isWon
    ? 'border-emerald-500/60 bg-emerald-500/10 animate-win-pulse'
    : isSlashed
      ? 'border-red-500/75 bg-red-500/15 animate-slash-pulse'
      : isRevealed
        ? 'border-monad-500/50 bg-monad-500/10'
        : isCommitted
          ? 'border-indigo-500/40 bg-indigo-950/30'
          : 'border-obsidian-700/80 bg-obsidian-950/70';

  const voteText = juror.choice === 0 ? optionA.split(' ')[0] : optionB.split(' ')[0];

  return (
    <div className={`rounded-xl border px-3 py-1.5 transition-all duration-300 ${cardStyle}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-bold text-white">{juror.label}</span>
            <span className="font-mono text-[10px] text-slate-400">
              {shortHash(juror.address, 6, 4)}
            </span>
          </div>
        </div>

        {/* Status Pill */}
        {isWon && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/25 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-400/70">
            <CheckCircle2 className="h-3 w-3" />+{juror.payoutMon} MON · WON
          </span>
        )}
        {isSlashed && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-red-600/30 px-2 py-0.5 font-mono text-[11px] font-bold text-red-100 ring-1 ring-red-400/80">
            <XCircle className="h-3 w-3" />-{juror.slashedMon} MON · SLASHED
          </span>
        )}
        {isCommitted && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
            <Lock className="h-3 w-3" /> Mühürlü
          </span>
        )}
        {isRevealed && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-monad-500/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-monad-200">
            <Eye className="h-3 w-3" /> Oy: {voteText}
          </span>
        )}
        {(juror.status === 'IDLE' || juror.status === 'PENDING') && (
          <span className="font-mono text-[10px] text-slate-500">0.01 MON hazır</span>
        )}
      </div>

      {/* Bottom row: revealed choice + explorer tx links */}
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="text-[10px] text-slate-400">
          {isWon || isSlashed || isRevealed ? (
            <>
              Oy:{' '}
              <strong className={isSlashed ? 'text-red-300' : 'text-emerald-300'}>
                {voteText}
              </strong>
            </>
          ) : isCommitted ? (
            'keccak256(roundId, juror, choice, salt)'
          ) : (
            'OCC izole slot bekliyor'
          )}
        </span>

        <div className="flex items-center gap-1">
          <TxPill label="Commit" hash={juror.commitTx} explorerBaseUrl={explorerBaseUrl} />
          <TxPill label="Reveal" hash={juror.revealTx} explorerBaseUrl={explorerBaseUrl} />
        </div>
      </div>
    </div>
  );
}

export function MizanDuelPanel({
  round,
  mode,
  isRunning,
  displayElapsedMs,
  errorMessage,
  onStart,
  onReset,
}: MizanDuelPanelProps) {
  const shownElapsedMs = displayElapsedMs ?? round.elapsedMs;
  const phaseIdx = getPhaseIndex(round.phase);
  const totalVotes = round.votesA + round.votesB;
  const pctA = totalVotes > 0 ? Math.round((round.votesA / totalVotes) * 100) : 0;
  const pctB = totalVotes > 0 ? Math.round((round.votesB / totalVotes) * 100) : 0;

  const settleUrl = getExplorerTxUrl(round.explorerBaseUrl, round.settleTxHash);
  const settleIsPlaceholder = isPlaceholderHash(round.settleTxHash);

  const winnerLabel =
    round.winningChoice === 0
      ? round.optionA
      : round.winningChoice === 1
        ? round.optionB
        : round.winningChoice === 2
          ? 'EŞİTLİK / İADE'
          : null;

  return (
    <section
      className={`flex flex-col rounded-2xl border p-5 transition-all duration-300 ${
        round.phase === 'SETTLED'
          ? 'border-emerald-500/70 bg-gradient-to-b from-emerald-950/25 via-obsidian-900 to-obsidian-900 shadow-[0_0_32px_-10px_rgba(16,185,129,0.4)]'
          : 'border-monad-500/45 bg-obsidian-900/95'
      }`}
    >
      {/* Header + Start CTA */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Initium · 6 sn Schelling Turu
            </span>
            <span className="rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-0.5 font-mono text-[11px] text-slate-300">
              Tur #{round.roundId} · 10 Hakem (7 Dürüst + 3 Trol)
            </span>
          </div>
          <h2 className="mt-2 font-display text-xl font-bold text-white">
            Kör Taahhüt + Deterministik On-Chain Slashing
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onStart}
            disabled={isRunning}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-monad-600 to-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-monad-900/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Tur Çalışıyor ({(shownElapsedMs / 1000).toFixed(1)}s)
              </>
            ) : round.phase === 'SETTLED' ? (
              <>
                <Play className="h-4 w-4 fill-current" />
                6 sn Turu Tekrarla
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                6 sn Canlı Turu Başlat
              </>
            )}
          </button>

          {round.phase !== 'IDLE' && !isRunning && (
            <button
              type="button"
              onClick={onReset}
              className="rounded-xl border border-obsidian-700 bg-obsidian-850 p-2.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
              title="Turu sıfırla"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="mt-3 rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
          {errorMessage}
        </div>
      )}

      {/* 3-Phase Live Stepper */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {PHASE_STEPS.map((step, idx) => {
          const isActive = phaseIdx === idx;
          const isCompleted = phaseIdx > idx || (round.phase === 'SETTLED' && idx === 2);

          return (
            <div
              key={step.key}
              className={`rounded-xl border px-3 py-2 transition-all ${
                isCompleted && idx === 2
                  ? 'border-emerald-500/70 bg-emerald-500/15'
                  : isActive
                    ? 'border-monad-400 bg-monad-500/20 shadow-[0_0_16px_-4px_rgba(131,110,249,0.5)]'
                    : isCompleted
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-obsidian-700/80 bg-obsidian-950/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`font-mono text-xs font-bold ${
                    isActive
                      ? 'text-white'
                      : isCompleted
                        ? 'text-emerald-300'
                        : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
                {isActive && round.phase !== 'SETTLED' && (
                  <span className="rounded bg-monad-500/30 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-monad-200">
                    {round.blocksLeft} blok
                  </span>
                )}
                {isCompleted && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">{step.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Live Tally + Economics Strip */}
      <div className="mt-3 rounded-xl border border-obsidian-700/80 bg-obsidian-950/85 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-mono font-bold text-emerald-300">
              {round.optionA.split(' ')[0]}: {round.votesA}
            </span>
            <span className="text-slate-600">|</span>
            <span className="font-mono font-bold text-red-300">
              {round.optionB.split(' ')[0]}: {round.votesB}
            </span>
          </div>

          {winnerLabel ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/40">
              <Sparkles className="h-3.5 w-3.5" />
              KARAR: {winnerLabel}
            </div>
          ) : (
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              Geçen süre: {(shownElapsedMs / 1000).toFixed(2)} sn · Kalan blok: {round.blocksLeft}
            </span>
          )}
        </div>

        {/* Vote Distribution Bar */}
        <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-obsidian-800">
          <div
            className="bg-emerald-500 transition-all duration-300"
            style={{ width: `${pctA}%` }}
          />
          <div
            className="bg-red-500 transition-all duration-300"
            style={{ width: `${pctB}%` }}
          />
        </div>

        {/* 4 Economics + Proof Metrics */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-obsidian-800 bg-obsidian-900 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-400">Toplam Stake</div>
            <div className="font-mono text-xs font-bold tabular-nums text-white">
              {round.totalStakedMon} MON
            </div>
          </div>
          <div className="rounded-lg border border-red-500/30 bg-red-950/20 px-2.5 py-1.5">
            <div className="text-[10px] text-red-300/80">Kesilen (3 Trol)</div>
            <div className="font-mono text-xs font-bold tabular-nums text-red-300">
              -{round.totalSlashedMon} MON
            </div>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-2.5 py-1.5">
            <div className="text-[10px] text-emerald-300/80">Dürüst Ödülü</div>
            <div className="font-mono text-xs font-bold tabular-nums text-emerald-300">
              +{round.rewardPerWinnerMon} MON
            </div>
          </div>
          <div className="rounded-lg border border-obsidian-800 bg-obsidian-900 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-400">
              {mode === 'live' ? 'Ölçülen Süre / Maliyet' : 'Simüle Süre / Maliyet'}
            </div>
            <div className="font-mono text-xs font-bold tabular-nums text-monad-300">
              {(round.elapsedMs / 1000).toFixed(2)}s · ~${round.estimatedCostUsd}
            </div>
          </div>
        </div>

        {/* Settle / Open Tx Explorer Proof Bar */}
        {(round.settleTxHash || round.openTxHash) && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-obsidian-800 pt-2 text-[11px]">
            <span className="font-mono text-slate-400">
              Gas:{' '}
              <strong className="text-slate-200">
                {Number(round.totalGasUsed || 0).toLocaleString('tr-TR')}
              </strong>{' '}
              · Bloklar:{' '}
              <strong className="text-slate-200">
                #{round.commitEndBlock} → #{round.revealEndBlock}
              </strong>
              {typeof round.syncTxCount === 'number' && round.syncTxCount > 0 && (
                <>
                  {' '}
                  · SyncTx: <strong className="text-monad-300">{round.syncTxCount}</strong>
                </>
              )}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {round.openTxHash && (
                <a
                  href={getExplorerTxUrl(round.explorerBaseUrl, round.openTxHash) ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-monad-500/40 bg-monad-500/15 px-2 py-1 font-mono text-[11px] font-semibold text-monad-200 transition hover:bg-monad-500/25"
                >
                  <span>Open Tx: {shortHash(round.openTxHash, 6, 4)}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {round.settleTxHash && (
                <a
                  href={settleUrl ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  <span>
                    {settleIsPlaceholder ? 'Settle Tx (Mock):' : 'Settle Tx (Explorer):'}{' '}
                    {shortHash(round.settleTxHash, 8, 6)}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 10 Jurors Grid (7 Honest + 3 Slashed Trolls) */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {round.jurors.map((juror) => (
          <JurorCard
            key={juror.address}
            juror={juror}
            optionA={round.optionA}
            optionB={round.optionB}
            explorerBaseUrl={round.explorerBaseUrl}
          />
        ))}
      </div>
    </section>
  );
}

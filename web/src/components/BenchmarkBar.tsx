import { Scale, Zap, Clock, Flame, Radio, Film, FlaskConical } from 'lucide-react';
import type { AppMode } from '../types/mizan';

interface BenchmarkBarProps {
  mode: AppMode;
  forcedMock: boolean;
  onToggleMock: () => void;
  measuredElapsedMs?: number;
  measuredCostUsd?: string;
  latestBlock?: number;
}

export function BenchmarkBar({
  mode,
  forcedMock,
  onToggleMock,
  measuredElapsedMs,
  measuredCostUsd,
  latestBlock,
}: BenchmarkBarProps) {
  const mizanTimeLabel =
    measuredElapsedMs && measuredElapsedMs > 0
      ? `${(measuredElapsedMs / 1000).toFixed(2)} sn`
      : '~6 sn';
  const mizanCostLabel = measuredCostUsd ? `$${measuredCostUsd}` : '<$0,02';

  const statusBadge =
    mode === 'live'
      ? {
          label: 'MONAD TESTNET · 10143',
          sub: 'CANLI',
          cls: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
          icon: <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-400" />,
        }
      : mode === 'recorded'
        ? {
            label: 'REPLAY · RECORDED',
            sub: 'TESTNET KAYDI',
            cls: 'border-monad-500/50 bg-monad-500/15 text-monad-300',
            icon: <Film className="h-3.5 w-3.5 text-monad-400" />,
          }
        : {
            label: 'MOCK · SİMÜLASYON',
            sub: 'VERİ: mock-round.json',
            cls: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
            icon: <FlaskConical className="h-3.5 w-3.5 text-amber-400" />,
          };

  return (
    <header className="sticky top-0 z-40 border-b border-obsidian-700/80 bg-obsidian-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-monad-500/50 bg-monad-500/15 text-monad-400 shadow-inner">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-white">
                INITIUM
              </span>
              <span className="rounded bg-monad-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-monad-300">
                v1 · MONAD
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              $0,01 x402 · 6 sn Schelling Mikro-Hakem
            </p>
          </div>
        </div>

        {/* Benchmark Strip */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-obsidian-700 bg-obsidian-900/90 px-3 py-1.5 text-xs">
          <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
            <Zap className="h-3.5 w-3.5 text-emerald-400" />
            <span>Initium (Monad):</span>
            <span className="font-mono tabular-nums text-white">
              {mizanTimeLabel} / {mizanCostLabel}
            </span>
          </div>

          <span className="hidden text-slate-600 sm:inline">vs</span>

          <div className="flex items-center gap-1.5 rounded-lg bg-obsidian-800 px-2 py-1 text-slate-300">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span>UMA:</span>
            <span className="font-mono text-amber-300">2–48 saat</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg bg-obsidian-800 px-2 py-1 text-slate-300">
            <Flame className="h-3.5 w-3.5 text-red-400" />
            <span>ETH 50 hakem:</span>
            <span className="font-mono text-red-300">$120+</span>
          </div>
        </div>

        {/* Honest Mode Badge + Replay Toggle */}
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${statusBadge.cls}`}
            title="Dürüst durum göstergesi: Mock veya kayıtlı replay modunda asla Canlı Testnet etiketi gösterilmez."
          >
            {statusBadge.icon}
            <span className="font-mono tracking-tight">{statusBadge.label}</span>
            {mode === 'live' && typeof latestBlock === 'number' && latestBlock > 0 && (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-emerald-200">
                #{latestBlock.toLocaleString('tr-TR')}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleMock}
            className="rounded-lg border border-obsidian-700 bg-obsidian-850 px-2.5 py-1.5 font-mono text-[11px] font-medium text-slate-300 transition hover:border-monad-500/60 hover:text-white"
            title="URL ?mock=1 replay modunu aç/kapat"
          >
            {forcedMock ? '?mock=1 AÇIK' : '?mock=1'}
          </button>
        </div>
      </div>
    </header>
  );
}

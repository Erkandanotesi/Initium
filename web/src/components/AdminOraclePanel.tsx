import { ShieldAlert, AlertTriangle, RotateCcw, KeyRound, Ban } from 'lucide-react';
import type { DisputePreset } from '../types/mizan';
import { shortHash } from '../lib/api';

export interface TamperLogEntry {
  id: number;
  time: string;
  fromLabel: string;
  toLabel: string;
  note: string;
}

interface AdminOraclePanelProps {
  preset: DisputePreset;
  operatorAddress: string;
  currentOutcome: 0 | 1;
  isTampered: boolean;
  tamperCount: number;
  tamperNote: string;
  logs: TamperLogEntry[];
  onTamper: () => void;
  onReset: () => void;
}

export function AdminOraclePanel({
  preset,
  operatorAddress,
  currentOutcome,
  isTampered,
  tamperCount,
  tamperNote,
  logs,
  onTamper,
  onReset,
}: AdminOraclePanelProps) {
  const outcomeLabel = currentOutcome === 0 ? preset.optionA : preset.optionB;
  const originalLabel = preset.honestChoice === 0 ? preset.optionA : preset.optionB;

  return (
    <section
      className={`relative flex flex-col justify-between rounded-2xl border p-5 transition-all duration-300 ${
        isTampered
          ? 'border-red-500/80 bg-gradient-to-b from-red-950/40 via-obsidian-900 to-obsidian-900 shadow-[0_0_30px_-8px_rgba(239,68,68,0.45)]'
          : 'border-red-500/30 bg-obsidian-900/95'
      }`}
    >
      <div>
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-md border border-red-500/40 bg-red-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-red-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Tek İmzalı Admin Oracle
            </div>
            <h2 className="mt-2 font-display text-xl font-bold text-white">
              Merkezî Operatör Riski
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Klasik model (*FlyNads / Tribün* acısı): Tek cüzdan kararı yazar.
            </p>
          </div>
          <span className="rounded-lg border border-red-500/30 bg-obsidian-950 px-2.5 py-1 font-mono text-[11px] text-red-300">
            1/1 İMZA
          </span>
        </div>

        {/* Operator identity */}
        <div className="mt-4 flex items-center justify-between rounded-xl border border-obsidian-700 bg-obsidian-950/80 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <KeyRound className="h-4 w-4 text-red-400" />
            <span>Yetkili Operatör</span>
          </div>
          <span className="font-mono text-slate-200">{shortHash(operatorAddress, 8, 6)}</span>
        </div>

        {/* Current Reported Outcome */}
        <div
          className={`mt-4 rounded-xl border p-4 transition-all ${
            isTampered
              ? 'border-red-500 bg-red-500/15'
              : 'border-obsidian-700 bg-obsidian-850/90'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider">
            <span className={isTampered ? 'text-red-300' : 'text-slate-400'}>
              {isTampered ? 'MANİPÜLE EDİLMİŞ KARAR' : 'BİLDİRİLEN KARAR'}
            </span>
            {isTampered && (
              <span className="rounded bg-red-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                DEĞİŞTİRİLDİ
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
            {isTampered && (
              <span className="font-display text-base font-semibold text-slate-500 line-through">
                {originalLabel}
              </span>
            )}
            <span
              className={`font-display text-2xl font-bold tracking-tight ${
                isTampered ? 'text-red-300' : 'text-white'
              }`}
            >
              {outcomeLabel}
            </span>
          </div>

          {isTampered ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-500/50 bg-red-950/70 p-2.5 text-xs text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <p className="font-medium leading-relaxed">{tamperNote}</p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-400">
              Şu an doğru görünüyor — ancak operatör tek tıkla sonucu tersine çevirebilir.
            </p>
          )}
        </div>

        {/* Primary Tamper CTA */}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onTamper}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-red-900/40 transition hover:bg-red-500 active:scale-[0.99]"
          >
            <AlertTriangle className="h-4 w-4" />
            Admin Sonucu Değiştir
          </button>

          {isTampered && (
            <button
              type="button"
              onClick={onReset}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-obsidian-700 bg-obsidian-850 px-3.5 py-3 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
              title="Admin panelini sıfırla"
            >
              <RotateCcw className="h-4 w-4" />
              Sıfırla
            </button>
          )}
        </div>

        {/* Vulnerability Metrics */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-red-500/25 bg-obsidian-950/70 p-2.5">
            <div className="text-[10px] font-medium uppercase text-slate-400">Slashing</div>
            <div className="mt-1 font-mono text-sm font-bold text-red-400">0 MON</div>
          </div>
          <div className="rounded-xl border border-red-500/25 bg-obsidian-950/70 p-2.5">
            <div className="text-[10px] font-medium uppercase text-slate-400">Kör Taahhüt</div>
            <div className="mt-1 flex items-center gap-1 font-mono text-sm font-bold text-red-400">
              <Ban className="h-3.5 w-3.5" /> YOK
            </div>
          </div>
          <div className="rounded-xl border border-red-500/25 bg-obsidian-950/70 p-2.5">
            <div className="text-[10px] font-medium uppercase text-slate-400">Müdahale</div>
            <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
              {tamperCount}×
            </div>
          </div>
        </div>
      </div>

      {/* Audit log */}
      <div className="mt-4 rounded-xl border border-obsidian-700/80 bg-obsidian-950/90 p-3">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Operatör İşlem Kaydı</span>
          <span className="font-mono text-red-400">CEZASIZ</span>
        </div>
        {logs.length === 0 ? (
          <p className="mt-2 font-mono text-[11px] text-slate-500">
            Henüz müdahale edilmedi. "Admin Sonucu Değiştir" butonuna basarak tek imzalı manipülasyonu görün.
          </p>
        ) : (
          <ul className="mt-2 max-h-28 space-y-1.5 overflow-y-auto pr-1">
            {logs.map((entry) => (
              <li
                key={entry.id}
                className="rounded-lg border border-red-500/30 bg-red-950/30 px-2.5 py-1.5 font-mono text-[11px] text-red-200"
              >
                <span className="text-red-400">[{entry.time}]</span> {entry.fromLabel} →{' '}
                <strong className="text-white">{entry.toLabel}</strong>
                <div className="text-[10px] text-red-300/80">
                  Sıfır slashing · sıfır kanıt · tek operatör imzası
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

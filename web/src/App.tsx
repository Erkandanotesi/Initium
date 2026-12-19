import { useCallback, useEffect, useRef, useState } from 'react';
import { Scale } from 'lucide-react';
import { BenchmarkBar } from './components/BenchmarkBar';
import { AdminOraclePanel, type TamperLogEntry } from './components/AdminOraclePanel';
import { MizanDuelPanel } from './components/MizanDuelPanel';
import { X402Console } from './components/X402Console';
import { EngineeringAndLimits } from './components/EngineeringAndLimits';
import { DISPUTE_PRESETS } from './lib/presets';
import {
  DEPLOYMENTS,
  MOCK_BUNDLE,
  fetchHealth,
  fetchLiveRound,
  getApiBaseUrl,
  isMockQueryForced,
  resolveAppMode,
  startLiveRound,
  tamperLiveAdminOracle,
} from './lib/api';
import { buildIdleRound, computeMockRoundFrame } from './lib/mockEngine';
import type { AppMode, DisputePreset, HealthResponse, RoundState } from './types/mizan';

export function App() {
  const [forcedMock, setForcedMock] = useState<boolean>(() => isMockQueryForced());
  const [liveHealth, setLiveHealth] = useState<HealthResponse | null>(null);
  const [preset, setPreset] = useState<DisputePreset>(DISPUTE_PRESETS[0]);

  const apiBaseUrl = getApiBaseUrl();
  const mode: AppMode = resolveAppMode(forcedMock, liveHealth);

  // Admin Oracle state (Left Panel)
  const [adminOperator, setAdminOperator] = useState<string>(MOCK_BUNDLE.adminOracle.operator);
  const [adminOutcome, setAdminOutcome] = useState<0 | 1>(preset.honestChoice);
  const [adminTampered, setAdminTampered] = useState(false);
  const [tamperCount, setTamperCount] = useState(0);
  const [tamperNote, setTamperNote] = useState(MOCK_BUNDLE.adminOracle.note);
  const [tamperLogs, setTamperLogs] = useState<TamperLogEntry[]>([]);

  // Mizan Round state (Right Panel)
  const [round, setRound] = useState<RoundState>(() => buildIdleRound(DISPUTE_PRESETS[0], mode));
  const [isRunning, setIsRunning] = useState(false);
  const [liveElapsedMs, setLiveElapsedMs] = useState(0);
  const [roundError, setRoundError] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const stopwatchRef = useRef<number | null>(null);

  const stopTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (stopwatchRef.current !== null) {
      window.clearInterval(stopwatchRef.current);
      stopwatchRef.current = null;
    }
  }, []);

  // Probe live backend health once when not forced to ?mock=1
  useEffect(() => {
    if (forcedMock || apiBaseUrl === null) {
      setLiveHealth(null);
      return;
    }
    let cancelled = false;
    fetchHealth(apiBaseUrl).then((data) => {
      if (!cancelled) setLiveHealth(data);
    });
    return () => {
      cancelled = true;
    };
  }, [forcedMock, apiBaseUrl]);

  // Sync round.mode when mode resolves (e.g. mock -> live) while IDLE
  useEffect(() => {
    setRound((prev) => (prev.phase === 'IDLE' && prev.mode !== mode ? { ...prev, mode } : prev));
  }, [mode]);

  // Cleanup intervals on unmount
  useEffect(() => stopTimers, [stopTimers]);

  const handleToggleMock = () => {
    const next = !forcedMock;
    setForcedMock(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (next) url.searchParams.set('mock', '1');
      else url.searchParams.delete('mock');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleSelectPreset = (nextPreset: DisputePreset) => {
    stopTimers();
    setIsRunning(false);
    setRoundError(null);
    setPreset(nextPreset);
    setAdminOutcome(nextPreset.honestChoice);
    setAdminTampered(false);
    setTamperCount(0);
    setTamperLogs([]);
    setRound(buildIdleRound(nextPreset, mode));
  };

  const handleAdminTamper = async () => {
    const nextOutcome: 0 | 1 = adminOutcome === 0 ? 1 : 0;
    const fromLabel = adminOutcome === 0 ? preset.optionA : preset.optionB;
    const toLabel = nextOutcome === 0 ? preset.optionA : preset.optionB;

    let note = MOCK_BUNDLE.adminOracle.note;
    if (mode === 'live' && apiBaseUrl !== null) {
      const liveResp = await tamperLiveAdminOracle(apiBaseUrl, nextOutcome);
      if (liveResp?.note) note = liveResp.note;
      if (liveResp?.operator) setAdminOperator(liveResp.operator);
    }

    setAdminOutcome(nextOutcome);
    setAdminTampered(nextOutcome !== preset.honestChoice);
    setTamperCount((c) => c + 1);
    setTamperNote(note);
    setTamperLogs((prev) => [
      {
        id: Date.now(),
        time: new Date().toLocaleTimeString('tr-TR', { hour12: false }),
        fromLabel,
        toLabel,
        note,
      },
      ...prev,
    ]);
  };

  const handleAdminReset = () => {
    setAdminOutcome(preset.honestChoice);
    setAdminTampered(false);
    setTamperCount(0);
    setTamperLogs([]);
  };

  const handleStartRound = async () => {
    stopTimers();
    setRoundError(null);
    setLiveElapsedMs(0);
    setIsRunning(true);

    // LIVE MODE: POST /api/demo/start + 500ms polling GET /api/rounds/:roundId
    if (mode === 'live' && apiBaseUrl !== null) {
      const startTs = performance.now();
      stopwatchRef.current = window.setInterval(() => {
        setLiveElapsedMs(Math.round(performance.now() - startTs));
      }, 100);

      try {
        const started = await startLiveRound(apiBaseUrl, {
          question: preset.question,
          optionA: preset.optionA,
          optionB: preset.optionB,
          honestChoice: preset.honestChoice,
          trollCount: 3,
        });

        const poll = async () => {
          try {
            const snapshot = await fetchLiveRound(apiBaseUrl, started.roundId);
            setRound(snapshot);
            if (snapshot.error) {
              stopTimers();
              setIsRunning(false);
              setRoundError(snapshot.error);
              return;
            }
            if (snapshot.phase === 'SETTLED') {
              stopTimers();
              setLiveElapsedMs(snapshot.elapsedMs);
              setIsRunning(false);
            }
          } catch (err) {
            stopTimers();
            setIsRunning(false);
            setRoundError(
              err instanceof Error ? err.message : 'Canlı tur polling sırasında hata oluştu.',
            );
          }
        };

        await poll();
        timerRef.current = window.setInterval(poll, 500);
        return;
      } catch (err) {
        stopTimers();
        setIsRunning(false);
        setRoundError(
          err instanceof Error ? err.message : 'Canlı tur başlatılamadı; ?mock=1 ile deneyebilirsiniz.',
        );
        return;
      }
    }

    // MOCK / RECORDED REPLAY MODE: 6.12s COMMIT -> REVEAL -> SETTLED timeline
    const startTs = performance.now();
    const totalDuration = MOCK_BUNDLE.round.elapsedMs || 6120;

    setRound(computeMockRoundFrame(80, preset, mode));

    timerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - startTs;
      const frame = computeMockRoundFrame(elapsed, preset, mode);
      setRound(frame);

      if (elapsed >= totalDuration || frame.phase === 'SETTLED') {
        stopTimers();
        setIsRunning(false);
      }
    }, 90);
  };

  const handleResetRound = () => {
    stopTimers();
    setIsRunning(false);
    setLiveElapsedMs(0);
    setRoundError(null);
    setRound(buildIdleRound(preset, mode));
  };

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100">
      <BenchmarkBar
        mode={mode}
        forcedMock={forcedMock}
        onToggleMock={handleToggleMock}
        measuredElapsedMs={round.phase === 'SETTLED' ? round.elapsedMs : undefined}
        measuredCostUsd={round.phase === 'SETTLED' ? round.estimatedCostUsd : undefined}
        latestBlock={liveHealth?.latestBlock}
      />

      <main className="mx-auto max-w-[1400px] space-y-4 px-4 py-3.5 sm:px-6">
        {/* Compact Active Dispute Banner + Preset Switcher */}
        <section className="rounded-2xl border border-obsidian-700/80 bg-obsidian-900/90 px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded bg-monad-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-monad-300">
                  <Scale className="h-3 w-3" />
                  Aktif İkili Anlaşmazlık
                </span>
                <span className="font-mono text-[11px] text-slate-400">{preset.tag}</span>
              </div>
              <h1 className="mt-1 font-display text-lg font-bold text-white sm:text-xl">
                “{preset.question}”
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {DISPUTE_PRESETS.map((item) => {
                const active = item.id === preset.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPreset(item)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-monad-400 bg-monad-500/20 text-white'
                        : 'border-obsidian-700 bg-obsidian-950 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                    }`}
                  >
                    {item.tag.split(' · ')[0]}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* HERO SPLIT-SCREEN DUEL (0:00 - 0:15 Shock) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <AdminOraclePanel
              preset={preset}
              operatorAddress={adminOperator}
              currentOutcome={adminOutcome}
              isTampered={adminTampered}
              tamperCount={tamperCount}
              tamperNote={tamperNote}
              logs={tamperLogs}
              onTamper={handleAdminTamper}
              onReset={handleAdminReset}
            />
          </div>

          <div className="lg:col-span-7">
            <MizanDuelPanel
              round={round}
              mode={mode}
              isRunning={isRunning}
              displayElapsedMs={isRunning && mode === 'live' ? liveElapsedMs : round.elapsedMs}
              errorMessage={roundError}
              onStart={handleStartRound}
              onReset={handleResetRound}
            />
          </div>
        </div>

        {/* x402 AI AGENT TEST CONSOLE (Slide 45 Showcase) */}
        <X402Console
          preset={preset}
          mode={mode}
          apiBaseUrl={apiBaseUrl}
          explorerBaseUrl={round.explorerBaseUrl || DEPLOYMENTS.explorerBaseUrl}
        />

        {/* ECOSYSTEM USERS + 3 ENGINEERING BADGES + HONEST v1 LIMITS */}
        <EngineeringAndLimits health={liveHealth} />

        {/* Minimal Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-obsidian-800 pt-4 pb-6 text-xs text-slate-500">
          <span>
            <strong className="text-slate-300">INITIUM</strong> — Monad Blitz Kayseri v2 · Trustless 6 sn
            Schelling Mikro-Hakem Protokolü
          </span>
          <span className="font-mono">
            Chain ID: {DEPLOYMENTS.chainId} · Facilitator: x402-facilitator.molandak.org
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;

import { useState } from 'react';
import {
  Bot,
  Terminal,
  Play,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Copy,
  Check,
  Coins,
  ShieldCheck,
} from 'lucide-react';
import type {
  AppMode,
  DisputePreset,
  X402Challenge,
  X402SettledResponse,
} from '../types/mizan';
import {
  MOCK_BUNDLE,
  getExplorerTxUrl,
  isPlaceholderHash,
  probeLiveX402Challenge,
  shortHash,
  submitLiveX402Payment,
} from '../lib/api';

interface X402ConsoleProps {
  preset: DisputePreset;
  mode: AppMode;
  apiBaseUrl: string | null;
  explorerBaseUrl: string;
}

type StepState = 'idle' | 'active' | 'done';

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

export function X402Console({
  preset,
  mode,
  apiBaseUrl,
  explorerBaseUrl,
}: X402ConsoleProps) {
  const [running, setRunning] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [challenge, setChallenge] = useState<X402Challenge | null>(null);
  const [settled, setSettled] = useState<X402SettledResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [stepElapsedMs, setStepElapsedMs] = useState(0);

  const getStepState = (stepNumber: number): StepState => {
    if (activeStep === 0) return 'idle';
    if (activeStep > stepNumber) return 'done';
    if (activeStep === stepNumber) return running ? 'active' : 'done';
    return 'idle';
  };

  async function runX402Flow() {
    if (running) return;
    setRunning(true);
    setError(null);
    setChallenge(null);
    setSettled(null);
    setStepElapsedMs(0);

    let stepTimer: number | null = null;
    const stopStepTimer = () => {
      if (stepTimer !== null) {
        window.clearInterval(stepTimer);
        stepTimer = null;
      }
    };

    try {
      // Step 1: Initial unpaid agent request
      setActiveStep(1);
      await sleep(450);

      // Step 2: Receive HTTP 402 challenge
      setActiveStep(2);
      let nextChallenge: X402Challenge;
      if (mode === 'live' && apiBaseUrl !== null) {
        nextChallenge = await probeLiveX402Challenge(apiBaseUrl, {
          question: preset.question,
          optionA: preset.optionA,
          optionB: preset.optionB,
        });
      } else {
        await sleep(600);
        nextChallenge = MOCK_BUNDLE.x402Dispute.http402Challenge;
      }
      setChallenge(nextChallenge);

      // Step 3: Sign/execute payment authorization and open+settle live round
      setActiveStep(3);
      const stepStart = performance.now();
      stepTimer = window.setInterval(() => {
        setStepElapsedMs(Math.round(performance.now() - stepStart));
      }, 100);

      let nextSettled: X402SettledResponse;
      if (mode === 'live' && apiBaseUrl !== null) {
        nextSettled = await submitLiveX402Payment(
          apiBaseUrl,
          {
            question: preset.question,
            optionA: preset.optionA,
            optionB: preset.optionB,
            honestChoice: preset.honestChoice,
            trollCount: 3,
          },
          { agentDemo: true },
        );
      } else {
        await sleep(1100);
        nextSettled = {
          ...MOCK_BUNDLE.x402Dispute.settledResponse,
          verdict: preset.honestChoice,
        };
      }
      stopStepTimer();

      // Step 4: RoundSettled verdict
      setActiveStep(4);
      await sleep(400);
      setSettled(nextSettled);
      setActiveStep(5);
    } catch (err) {
      stopStepTimer();
      setError(err instanceof Error ? err.message : 'x402 çağrısı sırasında hata oluştu.');
    } finally {
      stopStepTimer();
      setRunning(false);
    }
  }

  const verdictLabel =
    settled?.verdict === 0
      ? preset.optionA
      : settled?.verdict === 1
        ? preset.optionB
        : 'EŞİTLİK';

  const inspectorPayload = settled
    ? {
        request: 'POST /api/x402/dispute (with X-PAYMENT)',
        httpStatus: 200,
        mode,
        data: settled,
      }
    : challenge
      ? {
          request: 'POST /api/x402/dispute (unpaid)',
          httpStatus: challenge.status,
          data: challenge,
        }
      : {
          endpoint: 'POST /api/x402/dispute',
          price: '$0.01 USD (x402)',
          facilitator: 'https://x402-facilitator.molandak.org',
          network: 'monad-testnet (10143)',
          body: {
            question: preset.question,
            optionA: preset.optionA,
            optionB: preset.optionB,
          },
        };

  const handleCopy = () => {
    navigator.clipboard?.writeText(JSON.stringify(inspectorPayload, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const steps = [
    {
      num: 1,
      title: '1. POST /api/x402/dispute',
      desc: 'AI ajanı veya dApp, anlaşmazlık sorusunu tek HTTP çağrısıyla gönderir.',
    },
    {
      num: 2,
      title: '2. HTTP 402 Payment Required ($0.01)',
      desc: challenge
        ? `Fiyat: $${challenge.priceUsd} · Ağ: ${challenge.network} (${challenge.chainId})`
        : 'Sunucu $0,01 mikro-ödeme gereksinimini ve Monad Testnet bilgisini döner.',
    },
    {
      num: 3,
      title: '3. x402-facilitator.molandak.org İmzası',
      desc: settled
        ? settled.paymentMode === 'native-fallback'
          ? 'On-chain Monad Testnet MON fallback doğrulandı (paymentMode: native-fallback)'
          : `Ödeme doğrulandı · Mod: ${settled.paymentMode}`
        : running && activeStep === 3
          ? `On-chain ödeme + 6 sn Initium turu sonuçlanıyor... (${(stepElapsedMs / 1000).toFixed(1)}s)`
          : 'Ajan gas ödemeden ödeme yetkisini imzalar; facilitator on-chain settlement yapar.',
    },
    {
      num: 4,
      title: '4. RoundSettled Verdict',
      desc: settled
        ? `Karar: ${verdictLabel} · Güven: %${Math.round(settled.confidence * 100)} · ${(
            settled.elapsedMs / 1000
          ).toFixed(2)} sn`
        : 'Initium (MizanOracle) 6 sn turunu bitirir ve kesin on-chain kararı + tx hash’lerini döner.',
    },
  ];

  const paymentUrl = getExplorerTxUrl(explorerBaseUrl, settled?.paymentTxHash);
  const settleUrl = getExplorerTxUrl(explorerBaseUrl, settled?.settleTxHash);

  return (
    <section className="rounded-2xl border border-monad-500/35 bg-obsidian-900/95 p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-monad-500/40 bg-monad-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-monad-300">
              <Bot className="h-3.5 w-3.5" />
              x402 AI Ajan Test Konsolu
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-obsidian-700 bg-obsidian-950 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
              <Coins className="h-3 w-3" />
              $0,01 · HTTP 402 · x402-facilitator.molandak.org
            </span>
          </div>
          <h2 className="mt-2 font-display text-xl font-bold text-white">
            Tek HTTP Çağrısıyla Trustless Mikro-Hakemlik
          </h2>
        </div>

        <button
          type="button"
          onClick={runX402Flow}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-xl bg-monad-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-monad-900/40 transition hover:bg-monad-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {running ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              x402 Akışı Çalışıyor...
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" />
              AI Ajanı $0,01 x402 Çağrısı Yap
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* 4-Step Pipeline + Wire Inspector */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: 4 visual steps */}
        <div className="space-y-2.5 lg:col-span-7">
          {steps.map((step) => {
            const state = getStepState(step.num);
            return (
              <div
                key={step.num}
                className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 transition-all ${
                  state === 'done'
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : state === 'active'
                      ? 'border-monad-400 bg-monad-500/15 shadow-[0_0_20px_-6px_rgba(131,110,249,0.55)]'
                      : 'border-obsidian-700/80 bg-obsidian-950/75'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {state === 'done' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : state === 'active' ? (
                    <Loader2 className="h-4 w-4 animate-spin text-monad-300" />
                  ) : (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full border border-slate-600 font-mono text-[10px] text-slate-400">
                      {step.num}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-white">{step.title}</span>
                    {step.num === 2 && challenge && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                        HTTP {challenge.status}
                      </span>
                    )}
                    {step.num === 3 && settled && (
                      <span className="rounded bg-monad-500/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-monad-200">
                        {settled.paymentMode}
                      </span>
                    )}
                    {step.num === 4 && settled && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        HTTP 200 OK
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-300">{step.desc}</p>
                </div>
              </div>
            );
          })}

          {/* Settlement Explorer Proof Strip */}
          {settled && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/25 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                <span>
                  Tur #{settled.roundId} · Karar: <strong className="text-white">{verdictLabel}</strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={paymentUrl ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-monad-400/40 bg-monad-500/15 px-2 py-1 font-mono text-[11px] text-monad-200 transition hover:bg-monad-500/25"
                >
                  <span>
                    {isPlaceholderHash(settled.paymentTxHash) ? 'Payment (Mock):' : 'Payment Tx:'}{' '}
                    {shortHash(settled.paymentTxHash, 7, 5)}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={settleUrl ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 font-mono text-[11px] text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <span>
                    {isPlaceholderHash(settled.settleTxHash) ? 'Settle (Mock):' : 'Settle Tx:'}{' '}
                    {shortHash(settled.settleTxHash, 7, 5)}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Right: Raw JSON Wire Inspector */}
        <div className="flex flex-col rounded-xl border border-obsidian-700 bg-obsidian-950 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-obsidian-800 px-3.5 py-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-slate-300">
              <Terminal className="h-3.5 w-3.5 text-monad-400" />
              <span>x402 HTTP Wire Inspector</span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded border border-obsidian-700 bg-obsidian-900 px-2 py-0.5 font-mono text-[10px] text-slate-300 transition hover:text-white"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Kopyalandı' : 'JSON Kopyala'}
            </button>
          </div>
          <pre className="flex-1 overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-emerald-200/95">
            {JSON.stringify(inspectorPayload, null, 2)}
          </pre>
        </div>
      </div>
    </section>
  );
}

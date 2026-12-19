import rawDeployments from '@shared/deployments.json';
import rawMock from '@shared/mock-round.json';
import type {
  AppMode,
  DeploymentConfig,
  DemoStartRequest,
  DemoStartResponse,
  HealthResponse,
  MockRoundBundle,
  RoundState,
  X402Challenge,
  X402SettledResponse,
} from '../types/mizan';

export const DEPLOYMENTS = rawDeployments as DeploymentConfig;
export const MOCK_BUNDLE = rawMock as MockRoundBundle;

export function isPlaceholderHash(value?: string | null): boolean {
  if (!value) return true;
  if (/^0x0{38,}/i.test(value)) return true;
  return false;
}

export function hasRealRecordedHashes(): boolean {
  const settleHash = MOCK_BUNDLE.round.settleTxHash;
  return Boolean(settleHash && !isPlaceholderHash(settleHash));
}

export function isMockQueryForced(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('mock') === '1' || params.get('mock') === 'true';
}

export function getApiBaseUrl(): string | null {
  if (typeof window !== 'undefined') {
    const queryApi = new URLSearchParams(window.location.search).get('api')?.trim();
    if (queryApi) {
      if (queryApi === 'same-origin' || queryApi === '/') return '';
      return queryApi.replace(/\/+$/, '');
    }
  }
  const raw = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!raw) return null;
  if (raw === 'same-origin' || raw === '/') return '';
  return raw.replace(/\/+$/, '');
}

export function getExplorerTxUrl(explorerBaseUrl: string, txHash?: string | null): string | null {
  if (!txHash) return null;
  const base = explorerBaseUrl.replace(/\/+$/, '');
  return `${base}/tx/${txHash}`;
}

export function getExplorerAddressUrl(explorerBaseUrl: string, address?: string | null): string | null {
  if (!address || isPlaceholderHash(address)) return null;
  const base = explorerBaseUrl.replace(/\/+$/, '');
  return `${base}/address/${address}`;
}

export function shortHash(hash?: string | null, start = 6, end = 4): string {
  if (!hash) return '—';
  if (hash.length <= start + end + 2) return hash;
  return `${hash.slice(0, start)}…${hash.slice(-end)}`;
}

export async function fetchHealth(apiBaseUrl: string): Promise<HealthResponse | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${apiBaseUrl}/api/health`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as HealthResponse;
    return data;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function resolveAppMode(forcedMock: boolean, liveHealth: HealthResponse | null): AppMode {
  if (forcedMock) {
    return hasRealRecordedHashes() ? 'recorded' : 'mock';
  }
  const hasRealContract =
    Boolean(liveHealth?.contractAddress && !isPlaceholderHash(liveHealth.contractAddress)) ||
    Boolean(DEPLOYMENTS.mizanOracle && !isPlaceholderHash(DEPLOYMENTS.mizanOracle));

  if (liveHealth && liveHealth.status === 'ok' && liveHealth.chainId === 10143 && hasRealContract) {
    return 'live';
  }
  return hasRealRecordedHashes() ? 'recorded' : 'mock';
}

export async function startLiveRound(
  apiBaseUrl: string,
  payload: DemoStartRequest,
): Promise<DemoStartResponse> {
  const res = await fetch(`${apiBaseUrl}/api/demo/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Demo başlatılamadı (HTTP ${res.status})`);
  }
  return (await res.json()) as DemoStartResponse;
}

export async function fetchLiveRound(apiBaseUrl: string, roundId: number): Promise<RoundState> {
  const res = await fetch(`${apiBaseUrl}/api/rounds/${roundId}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Tur bilgisi alınamadı (HTTP ${res.status})`);
  }
  return (await res.json()) as RoundState;
}

export async function tamperLiveAdminOracle(
  apiBaseUrl: string,
  targetOutcome: 0 | 1,
): Promise<{ operator?: string; tamperedOutcome: 0 | 1; note: string } | null> {
  try {
    const res = await fetch(`${apiBaseUrl}/api/admin-oracle/tamper`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetOutcome }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { operator?: string; tamperedOutcome: 0 | 1; note: string };
  } catch {
    return null;
  }
}

export async function probeLiveX402Challenge(
  apiBaseUrl: string,
  payload: { question: string; optionA: string; optionB: string },
): Promise<X402Challenge> {
  const res = await fetch(`${apiBaseUrl}/api/x402/dispute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  return {
    status: res.status,
    priceUsd: body.priceUsd ?? MOCK_BUNDLE.x402Dispute.http402Challenge.priceUsd,
    network: body.network ?? 'monad-testnet',
    chainId: body.chainId ?? 10143,
    facilitator: body.facilitator ?? DEPLOYMENTS.x402Facilitator,
    description: body.description ?? MOCK_BUNDLE.x402Dispute.http402Challenge.description,
    accepts: Array.isArray(body.accepts) ? body.accepts : undefined,
  };
}

export async function submitLiveX402Payment(
  apiBaseUrl: string,
  payload: {
    question: string;
    optionA: string;
    optionB: string;
    honestChoice?: 0 | 1;
    trollCount?: number;
  },
  options?: {
    paymentSignature?: string;
    nativeTxHash?: string;
    agentDemo?: boolean;
  },
): Promise<X402SettledResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const body: Record<string, unknown> = {
    question: payload.question,
    optionA: payload.optionA,
    optionB: payload.optionB,
    honestChoice: payload.honestChoice ?? 0,
    trollCount: payload.trollCount ?? 3,
  };

  if (options?.paymentSignature) {
    headers['PAYMENT-SIGNATURE'] = options.paymentSignature;
  } else if (options?.nativeTxHash) {
    headers['X-MONAD-PAYMENT-TX'] = options.nativeTxHash;
  } else {
    headers['X-X402-AGENT-DEMO'] = 'true';
    body.agentDemo = true;
  }

  const res = await fetch(`${apiBaseUrl}/api/x402/dispute`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof data?.error === 'string' ? `: ${data.error}` : '';
    throw new Error(`x402 settlement başarısız (HTTP ${res.status}${detail})`);
  }
  return data as X402SettledResponse;
}

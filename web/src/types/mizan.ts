export type RoundPhase = 'IDLE' | 'COMMIT' | 'REVEAL' | 'SETTLED';

export type JurorStatus =
  | 'IDLE'
  | 'PENDING'
  | 'COMMITTED'
  | 'REVEALED'
  | 'WON'
  | 'SLASHED'
  | 'REFUNDED';

export type AppMode = 'live' | 'recorded' | 'mock';

export interface DeploymentConfig {
  chainId: number;
  network: string;
  mizanOracle: string | null;
  deployer: string | null;
  deployTxHash: string | null;
  verified: boolean;
  rpcPrimary: string;
  rpcFallback: string;
  explorerBaseUrl: string;
  x402Facilitator: string;
  updatedAt: string | null;
}

export interface HealthResponse {
  status: string;
  chainId: number;
  activeRpc: string;
  x402Facilitator: string;
  contractAddress: string | null;
  latestBlock: number;
  mode?: string;
}

export interface JurorState {
  address: string;
  label: string;
  role: 'honest' | 'troll';
  choice: 0 | 1;
  commitTx: string | null;
  revealTx: string | null;
  slashedMon: string;
  payoutMon: string;
  status: JurorStatus;
}

export interface RoundState {
  roundId: number;
  mode: string;
  question: string;
  optionA: string;
  optionB: string;
  phase: RoundPhase;
  blocksLeft: number;
  commitEndBlock: number;
  revealEndBlock: number;
  votesA: number;
  votesB: number;
  winningChoice: 0 | 1 | 2 | null;
  totalStakedMon: string;
  totalSlashedMon: string;
  rewardPerWinnerMon: string;
  settleTxHash: string | null;
  elapsedMs: number;
  totalGasUsed: string;
  estimatedCostUsd: string;
  explorerBaseUrl: string;
  jurors: JurorState[];
  openTxHash?: string | null;
  syncTxCount?: number;
  fallbackTxCount?: number;
  error?: string;
}

export interface DemoStartRequest {
  question: string;
  optionA: string;
  optionB: string;
  honestChoice: 0 | 1;
  trollCount: number;
}

export interface DemoStartResponse {
  roundId: number;
  openTxHash: string;
  commitEndBlock: number;
  revealEndBlock: number;
  mode: 'live' | 'mock';
}

export interface X402Challenge {
  status: number;
  priceUsd: string;
  network: string;
  chainId: number;
  facilitator: string;
  description: string;
  accepts?: Array<Record<string, unknown>>;
}

export interface X402SettledResponse {
  paymentMode: string;
  paymentTxHash: string;
  roundId: number;
  verdict: 0 | 1 | 2;
  confidence: number;
  settleTxHash: string;
  elapsedMs: number;
}

export interface AdminOracleData {
  operator: string;
  originalOutcome: 0 | 1;
  tamperedOutcome: 0 | 1;
  note: string;
}

export interface MockRoundBundle {
  health: HealthResponse;
  round: RoundState;
  x402Dispute: {
    http402Challenge: X402Challenge;
    settledResponse: X402SettledResponse;
  };
  adminOracle: AdminOracleData;
}

export interface DisputePreset {
  id: string;
  tag: string;
  question: string;
  optionA: string;
  optionB: string;
  honestChoice: 0 | 1;
}

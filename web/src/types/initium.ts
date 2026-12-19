export type AuctionMode = 'live' | 'recorded-live' | 'mock';
export type AuctionStatus = 'LIVE' | 'ENDED' | 'CLAIMED';

export type BidStatus = 'LEADING' | 'OUTBID' | 'WON';

export interface BidRecord {
  bidIndex: number;
  bidderTag: string;
  displayTag: string;
  amountMon: string;
  timestampMs: number;
  elapsedMs: number;
  txHash: string;
  txFrom: string;
  isSyndicate: boolean;
  syndicateId: number | null;
  partnerCount: number;
  status: BidStatus;
  refunded: boolean;
  extendedTimer: boolean;
}

export type SyndicateStatus =
  | 'OPEN_LISTING'
  | 'ACTIVE'
  | 'ACTIVE_READY'
  | 'ACTIVE_LEADING'
  | 'ACTIVE_OUTBID'
  | 'WON'
  | 'WON_PARTIAL_REVEAL'
  | 'WON_REVEALED'
  | 'LOST'
  | 'WITHDRAWN'
  | 'CANCELLED';

export interface SyndicateRevealInfo {
  revealAddr: string;
  contactNote: string;
  sharePct?: number;
  txHash?: string;
  revealedAtMs?: number;
}

export interface SyndicateRecord {
  syndicateId: number;
  status: SyndicateStatus;
  syndicateTag: string | null;
  displayTag: string;
  creatorTag: string;
  creatorDisplayTag: string;
  partnerTag: string | null;
  partnerDisplayTag: string | null;
  creatorAmountMon: string;
  neededAmountMon: string;
  partnerAmountMon: string;
  totalPoolMon: string;
  totalTargetMon?: string;
  creatorSharePct: number;
  partnerSharePct: number;
  revealed: boolean;
  creatorReveal: SyndicateRevealInfo | null;
  partnerReveal: SyndicateRevealInfo | null;
  creatorWithdrawn?: boolean;
  partnerWithdrawn?: boolean;
  txHash: string;
  joinTxHash?: string;
}

export interface ClaimRecord {
  claimed: boolean;
  winnerTag: string | null;
  isSyndicate: boolean;
  syndicateId: number | null;
  recipientAddress: string | null;
  claimTxHash: string | null;
}

export interface TelemetryRecord {
  avgConfirmMs: number;
  totalGasUsed: string;
  estimatedCostUsd: string;
  monadBlockTimeMs: number;
  ethCompareSec: number;
}

export interface ClassicRiskEvent {
  step: number;
  label: string;
  detail: string;
}

export interface ClassicComparison {
  exposedWhaleAddress: string;
  exposedLabel: string;
  riskEvents: ClassicRiskEvent[];
}

export interface AuctionSnapshot {
  mode: AuctionMode;
  chainId: number;
  auctionId: number;
  title: string;
  itemDescription: string;
  itemHash: string;
  seller: string;
  allowSyndicate: boolean;
  status: AuctionStatus;
  startPriceMon: string;
  minIncrementMon: string;
  highestBidMon: string;
  highestBidderTag: string | null;
  highestBidderDisplay: string | null;
  bidCount: number;
  antiSnipeWindowSec: number;
  antiSnipeExtensions: number;
  endTimeUnix: number;
  remainingSec: number;
  relayerAddress: string;
  explorerBaseUrl: string;
  bids: BidRecord[];
  syndicates: SyndicateRecord[];
  claim: ClaimRecord;
  telemetry: TelemetryRecord;
  classicComparison: ClassicComparison;
}

export interface DeploymentsConfig {
  chainId: number;
  network: string;
  shadowAuction: string | null;
  deployer: string | null;
  relayer: string | null;
  deployTxHash: string | null;
  verified: boolean;
  rpcPrimary: string;
  rpcFallback: string;
  explorerBaseUrl: string;
  x402Facilitator: string;
  updatedAt: string | null;
}

export interface HealthResponse {
  ok: boolean;
  chainId: number;
  shadowAuction?: string | null;
  relayerAddress?: string | null;
  rpcMode?: string;
}

export interface EphemeralIdentity {
  ephemeralPrivKey: string;
  ephemeralAddr: string;
  bidderTag: string;
  displayTag: string;
  nonce: number;
  createdAtMs: number;
}

export interface SignedEphemeralPayload {
  ephemeralAddr: string;
  bidderTag: string;
  displayTag: string;
  nonce: number;
  signature: string;
  action: string;
  message: string;
}

export interface CreateAuctionInput {
  title: string;
  itemDescription?: string;
  startPriceMon: string;
  minIncrementMon: string;
  durationSec: number;
  antiSnipeWindowSec?: number;
  allowSyndicate: boolean;
}

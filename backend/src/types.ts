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
  status: "LEADING" | "OUTBID" | "WON";
  refunded: boolean;
  extendedTimer: boolean;
}

export interface SyndicateRevealInfo {
  revealAddr: string;
  contactNote: string;
  sharePct: number;
  revealedAtMs: number;
  txHash: string;
}

export interface SyndicateSnapshot {
  syndicateId: number;
  status: "OPEN_LISTING" | "ACTIVE_READY" | "ACTIVE_LEADING" | "WON_PARTIAL_REVEAL" | "WON_REVEALED" | "LOST" | "WITHDRAWN" | "CANCELLED";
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

export interface AuctionClaimSnapshot {
  claimed: boolean;
  winnerTag: string | null;
  isSyndicate: boolean;
  syndicateId: number | null;
  recipientAddress: string | null;
  claimTxHash: string | null;
}

export interface AuctionSnapshot {
  mode: "live" | "recorded-live" | "mock";
  chainId: number;
  auctionId: number;
  title: string;
  itemDescription: string;
  itemHash: string;
  seller: string;
  allowSyndicate: boolean;
  status: "LIVE" | "ENDED" | "CLAIMED";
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
  syndicates: SyndicateSnapshot[];
  claim: AuctionClaimSnapshot;
  telemetry: {
    avgConfirmMs: number;
    totalGasUsed: string;
    estimatedCostUsd: string;
    monadBlockTimeMs: number;
    ethCompareSec: number;
  };
  classicComparison: {
    exposedWhaleAddress: string;
    exposedLabel: string;
    riskEvents: Array<{ step: number; label: string; detail: string }>;
  };
}

import { formatEther, keccak256, parseEther, toHex, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { shadowAuctionAbi } from "./abi.js";
import { config } from "./config.js";
import {
  computeBidderTag,
  computeSyndicateTag,
  signClaimWin,
  signCreateSyndicateListing,
  signJoinSyndicate,
  signPlaceBid,
  signPlaceSyndicateBid,
  signRevealSyndicate,
  signTopUpSyndicate,
  signWithdrawSyndicateShare,
} from "./eip712.js";
import { botSenders, deployerSender, relayerSender, sleep, withRpcFailover } from "./rpc.js";
import type { AuctionSnapshot, BidRecord, SyndicateRevealInfo, SyndicateSnapshot } from "./types.js";

const DEFAULT_CLASSIC_COMPARISON: AuctionSnapshot["classicComparison"] = {
  exposedWhaleAddress: "0xAbC1...9F22",
  exposedLabel: "Tanınan Koleksiyoner / Rakip Firma",
  riskEvents: [
    {
      step: 1,
      label: "Kimlik İfşası",
      detail: "tx.from doğrudan ana cüzdanı gösterdi → tüm bakiye ve geçmiş harcamalar açık.",
    },
    {
      step: 2,
      label: "Takip / Fiyat Şişirme",
      detail: "Rakipler balinanın girdiğini görünce 'kesin değerlidir' deyip fiyatı yapay olarak %45 şişirdi.",
    },
    {
      step: 3,
      label: "Güvensiz Ortaklık Engeli",
      detail: "Bütçesi tek başına yetmeyenler yabancı biriyle para birleştiremedi; kaybedenlerin bütçesi de zincirde kaldı.",
    },
  ],
};

interface EphemeralSession {
  privateKey: Hex;
  address: Address;
  bidderTag: Hex;
}

interface SyndicateMeta {
  syndicateId: number;
  auctionId: number;
  createTxHash: Hex;
  joinTxHash?: Hex;
  creatorSession?: EphemeralSession;
  partnerSession?: EphemeralSession;
  creatorRevealInfo?: SyndicateRevealInfo;
  partnerRevealInfo?: SyndicateRevealInfo;
}

interface AuctionMeta {
  auctionId: number;
  title: string;
  itemDescription: string;
  createTxHash?: Hex;
  bids: BidRecord[];
  syndicateIds: number[];
  syndicatesScanned: boolean;
  antiSnipeExtensions: number;
  totalGasUsed: bigint;
  confirmSamplesMs: number[];
  claimTxHash: Hex | null;
  claimRecipient: Address | null;
  claimWinnerTag: Hex | null;
  claimIsSyndicate: boolean;
  claimSyndicateId: number | null;
  sessionsByTag: Map<string, EphemeralSession>;
  sessionsByClientKey: Map<string, EphemeralSession>;
  lastSingleWinnerTag: Hex | null;
}

const auctionMetaMap = new Map<number, AuctionMeta>();
const syndicateMetaMap = new Map<number, SyndicateMeta>();
const snapshotCache = new Map<number, { snapshot: AuctionSnapshot; fetchedAt: number }>();
const inFlightSnapshots = new Map<number, Promise<AuctionSnapshot>>();
const SNAPSHOT_CACHE_TTL_MS = 1500;

function invalidateSnapshotCache(auctionIdNum: number): void {
  snapshotCache.delete(auctionIdNum);
}

export function formatShortHex(hex: string): string {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  return clean.slice(0, 4).toUpperCase();
}

export function formatSingleDisplayTag(bidderTag: string): string {
  return `GİZLİ MÜHÜR #${formatShortHex(bidderTag)}`;
}

export function formatSyndicateDisplayTag(syndicateTag: string, withPartnerCount = false): string {
  const base = `ORTAK MÜHÜR #${formatShortHex(syndicateTag)}`;
  return withPartnerCount ? `${base} · 2 Ortak` : base;
}

export function formatMon(wei: bigint): string {
  const raw = formatEther(wei);
  const num = Number(raw);
  if (!Number.isFinite(num)) return raw;
  const fixed = num.toFixed(4).replace(/0+$/, "");
  if (fixed.endsWith(".")) return `${fixed}00`;
  const decLen = fixed.includes(".") ? fixed.split(".")[1].length : 0;
  return decLen < 2 ? num.toFixed(2) : fixed;
}

function getOrCreateMeta(auctionId: number): AuctionMeta {
  let meta = auctionMetaMap.get(auctionId);
  if (!meta) {
    meta = {
      auctionId,
      title: `Initium Canlı Müzayede #${auctionId}`,
      itemDescription:
        "Fiyat %100 şeffaf ve 0.6s senkron finality ile canlı güncellenir; teklifçilerin ve ortakların kimliği yalnızca kazanma halinde açılır.",
      bids: [],
      syndicateIds: [],
      syndicatesScanned: false,
      antiSnipeExtensions: 0,
      totalGasUsed: 0n,
      confirmSamplesMs: [],
      claimTxHash: null,
      claimRecipient: null,
      claimWinnerTag: null,
      claimIsSyndicate: false,
      claimSyndicateId: null,
      sessionsByTag: new Map(),
      sessionsByClientKey: new Map(),
      lastSingleWinnerTag: null,
    };
    auctionMetaMap.set(auctionId, meta);
  }
  return meta;
}

function recordTelemetry(meta: AuctionMeta, elapsedMs: number, gasUsed: bigint): void {
  meta.confirmSamplesMs.push(Math.max(1, Math.round(elapsedMs)));
  meta.totalGasUsed += gasUsed;
}

function createEphemeralSession(auctionId: bigint, providedPk?: Hex): EphemeralSession {
  const pk = providedPk ?? generatePrivateKey();
  const account = privateKeyToAccount(pk);
  const bidderTag = computeBidderTag(auctionId, account.address);
  return { privateKey: pk, address: account.address, bidderTag };
}

function getOrCreateClientSession(
  meta: AuctionMeta,
  auctionId: bigint,
  clientKey?: string,
  providedPk?: Hex,
): EphemeralSession {
  if (providedPk) {
    const s = createEphemeralSession(auctionId, providedPk);
    meta.sessionsByTag.set(s.bidderTag.toLowerCase(), s);
    if (clientKey) meta.sessionsByClientKey.set(clientKey.toLowerCase(), s);
    return s;
  }
  const normalizedKey = (clientKey ?? "").trim().toLowerCase();
  if (normalizedKey) {
    const existing = meta.sessionsByClientKey.get(normalizedKey);
    if (existing) return existing;
  }
  const created = createEphemeralSession(auctionId);
  meta.sessionsByTag.set(created.bidderTag.toLowerCase(), created);
  if (normalizedKey) meta.sessionsByClientKey.set(normalizedKey, created);
  return created;
}

function resolveRawStrictSig(input: { sig?: string; signature?: string }): Hex | undefined {
  // Only treat explicit `sig` as a strict client-signed EIP-712 signature.
  // Person B's preview wallet sends a placeholder `signature` field (non-EIP-712),
  // so we route those through the backend's real EIP-712 ephemeral session signer.
  if (typeof input.sig === "string" && /^0x[0-9a-fA-F]{130}$/.test(input.sig.trim())) {
    return input.sig.trim() as Hex;
  }
  return undefined;
}

function parseAddress(val: unknown, field: string): Address {
  const s = typeof val === "string" ? val.trim() : "";
  if (!/^0x[0-9a-fA-F]{40}$/.test(s)) {
    throw new Error(`Invalid address for ${field}`);
  }
  return s as Address;
}

function parseOptionalHexKey(val: unknown): Hex | undefined {
  if (typeof val !== "string") return undefined;
  const s = val.trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(s)) return undefined;
  return s as Hex;
}

function parseMonToWei(val: unknown, field: string): bigint {
  if (typeof val === "number" && Number.isFinite(val) && val > 0) {
    return parseEther(val.toString());
  }
  if (typeof val === "string" && val.trim().length > 0) {
    const parsed = parseEther(val.trim());
    if (parsed <= 0n) throw new Error(`${field} must be > 0`);
    return parsed;
  }
  throw new Error(`Invalid MON amount for ${field}`);
}

let fundRoundRobin = 0;
function pickBotSender(index?: number) {
  if (index !== undefined) return botSenders[index % botSenders.length];
  const sender = botSenders[fundRoundRobin % botSenders.length];
  fundRoundRobin++;
  return sender;
}

async function readTagNonce(bidderTag: Hex): Promise<bigint> {
  return withRpcFailover((c) =>
    c.readContract({
      address: config.shadowAuctionAddress,
      abi: shadowAuctionAbi,
      functionName: "tagNonces",
      args: [bidderTag],
    }),
  );
}

async function readAnonBalance(bidderTag: Hex): Promise<bigint> {
  return withRpcFailover((c) =>
    c.readContract({
      address: config.shadowAuctionAddress,
      abi: shadowAuctionAbi,
      functionName: "anonymousBalances",
      args: [bidderTag],
    }),
  );
}

async function readNativeBalance(addr: Address): Promise<bigint> {
  return withRpcFailover((c) => c.getBalance({ address: addr }));
}

async function ensureSenderFunded(
  sender: (typeof botSenders)[number],
  deficit: bigint,
): Promise<boolean> {
  const gasBuffer = parseEther("0.05");
  const required = deficit + gasBuffer;
  const bal = await readNativeBalance(sender.account.address);
  if (bal >= required) return true;

  if (deployerSender.account.address.toLowerCase() === sender.account.address.toLowerCase()) {
    throw new Error("Fonlama cüzdanında yeterli test MON yok");
  }

  const topUpAmount = deficit + parseEther("2.0");
  const deployerBal = await readNativeBalance(deployerSender.account.address);
  if (deployerBal < topUpAmount + gasBuffer) {
    throw new Error("Fonlama cüzdanında yeterli test MON yok");
  }
  await deployerSender.sendValueTransfer(sender.account.address, topUpAmount);
  return true;
}

async function ensureTagFunded(bidderTag: Hex, minWei: bigint, meta: AuctionMeta, botIdx?: number): Promise<void> {
  const current = await readAnonBalance(bidderTag);
  if (current >= minWei) return;
  const deficit = minWei - current;
  const gasBuffer = parseEther("0.05");
  const required = deficit + gasBuffer;

  let sender = pickBotSender(botIdx);
  if (botIdx === undefined) {
    const startIdx = fundRoundRobin % botSenders.length;
    for (let i = 0; i < botSenders.length; i++) {
      const candidate = botSenders[(startIdx + i) % botSenders.length];
      try {
        const candBal = await readNativeBalance(candidate.account.address);
        if (candBal >= required) {
          sender = candidate;
          break;
        }
      } catch {
        // try next candidate
      }
    }
  }

  await ensureSenderFunded(sender, deficit);

  const res = await sender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "depositForTag",
    args: [bidderTag],
    value: deficit,
    gas: 100_000n,
  });
  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);
}

async function readOnChainAuction(auctionId: bigint) {
  return withRpcFailover((c) =>
    c.readContract({
      address: config.shadowAuctionAddress,
      abi: shadowAuctionAbi,
      functionName: "getAuction",
      args: [auctionId],
    }),
  );
}

async function readOnChainSyndicate(syndicateId: bigint) {
  return withRpcFailover((c) =>
    c.readContract({
      address: config.shadowAuctionAddress,
      abi: shadowAuctionAbi,
      functionName: "getSyndicate",
      args: [syndicateId],
    }),
  );
}

async function readNextAuctionId(): Promise<bigint> {
  return withRpcFailover((c) =>
    c.readContract({
      address: config.shadowAuctionAddress,
      abi: shadowAuctionAbi,
      functionName: "nextAuctionId",
    }),
  );
}

async function readNextSyndicateId(): Promise<bigint> {
  return withRpcFailover((c) =>
    c.readContract({
      address: config.shadowAuctionAddress,
      abi: shadowAuctionAbi,
      functionName: "nextSyndicateId",
    }),
  );
}

export async function listAuctionIds(): Promise<number[]> {
  const known = Array.from(auctionMetaMap.keys()).sort((a, b) => b - a);
  if (known.length > 0) return known;
  const nextId = Number(await readNextAuctionId());
  const ids: number[] = [];
  for (let i = nextId - 1; i >= 1 && ids.length < 20; i--) {
    ids.push(i);
  }
  return ids;
}

function refreshDynamicSnapshotFields(snapshot: AuctionSnapshot): AuctionSnapshot {
  const nowUnix = Math.floor(Date.now() / 1000);
  const remainingSec = Math.max(0, snapshot.endTimeUnix - nowUnix);
  const status: AuctionSnapshot["status"] = snapshot.claim.claimed
    ? "CLAIMED"
    : remainingSec === 0
      ? "ENDED"
      : "LIVE";
  return { ...snapshot, remainingSec, status };
}

export async function getAuctionSnapshot(auctionIdNum: number): Promise<AuctionSnapshot> {
  const cached = snapshotCache.get(auctionIdNum);
  if (cached && Date.now() - cached.fetchedAt < SNAPSHOT_CACHE_TTL_MS) {
    return refreshDynamicSnapshotFields(cached.snapshot);
  }
  const existingPromise = inFlightSnapshots.get(auctionIdNum);
  if (existingPromise) {
    const snap = await existingPromise;
    return refreshDynamicSnapshotFields(snap);
  }

  const fetchPromise = fetchAuctionSnapshot(auctionIdNum)
    .then((snapshot) => {
      snapshotCache.set(auctionIdNum, { snapshot, fetchedAt: Date.now() });
      return snapshot;
    })
    .finally(() => {
      inFlightSnapshots.delete(auctionIdNum);
    });
  inFlightSnapshots.set(auctionIdNum, fetchPromise);
  return fetchPromise;
}

async function fetchAuctionSnapshot(auctionIdNum: number): Promise<AuctionSnapshot> {
  const auctionId = BigInt(auctionIdNum);
  const onChain = await readOnChainAuction(auctionId);
  if (onChain.seller === "0x0000000000000000000000000000000000000000") {
    throw new Error(`Auction #${auctionIdNum} not found`);
  }

  const meta = getOrCreateMeta(auctionIdNum);
  const nowUnix = Math.floor(Date.now() / 1000);
  const endTimeUnix = Number(onChain.endTime);
  const remainingSec = Math.max(0, endTimeUnix - nowUnix);
  const ended = remainingSec === 0;
  const status: AuctionSnapshot["status"] = onChain.claimed ? "CLAIMED" : ended ? "ENDED" : "LIVE";

  // Check if highest bidder is a syndicate
  const zeroTag = "0x0000000000000000000000000000000000000000000000000000000000000000";
  const hasLeader = onChain.highestBidderTag !== zeroTag && onChain.highestBid > 0n;
  let leaderSynId = 0n;
  if (hasLeader) {
    leaderSynId = await withRpcFailover((c) =>
      c.readContract({
        address: config.shadowAuctionAddress,
        abi: shadowAuctionAbi,
        functionName: "syndicateIdByTag",
        args: [onChain.highestBidderTag],
      }),
    );
  }
  const leaderIsSyn = leaderSynId > 0n;

  // Build syndicates array from metadata OR scan chain once if backend restarted
  if (!meta.syndicatesScanned) {
    const nextSyn = Number(await readNextSyndicateId());
    for (let sid = 1; sid < nextSyn; sid++) {
      const s = await readOnChainSyndicate(BigInt(sid));
      if (Number(s.auctionId) === auctionIdNum && !meta.syndicateIds.includes(sid)) {
        meta.syndicateIds.push(sid);
      }
    }
    meta.syndicatesScanned = true;
  }

  const syndicates: SyndicateSnapshot[] = [];
  for (const sid of meta.syndicateIds) {
    const s = await readOnChainSyndicate(BigInt(sid));
    const smeta = syndicateMetaMap.get(sid);
    const hasPartner = s.partnerTag !== zeroTag;
    const isLeading = hasPartner && s.syndicateTag.toLowerCase() === onChain.highestBidderTag.toLowerCase();

    const targetWei = s.creatorAmount + s.neededAmount;
    const totalForPct = hasPartner ? s.creatorAmount + s.partnerAmount : targetWei;
    const creatorSharePct = totalForPct > 0n ? Math.round(Number((s.creatorAmount * 10000n) / totalForPct) / 100) : 0;
    const partnerSharePct = 100 - creatorSharePct;

    let synStatus: SyndicateSnapshot["status"];
    if (!hasPartner) {
      synStatus = s.creatorWithdrawn ? "CANCELLED" : "OPEN_LISTING";
    } else if (isLeading && ended) {
      synStatus = s.creatorRevealed && s.partnerRevealed ? "WON_REVEALED" : "WON_PARTIAL_REVEAL";
    } else if (isLeading) {
      synStatus = "ACTIVE_LEADING";
    } else if (s.creatorWithdrawn || s.partnerWithdrawn) {
      synStatus = "WITHDRAWN";
    } else if (ended) {
      synStatus = "LOST";
    } else {
      synStatus = "ACTIVE_READY";
    }

    const creatorReveal: SyndicateRevealInfo | null = s.creatorRevealed
      ? smeta?.creatorRevealInfo ?? {
          revealAddr: s.creatorRevealAddr,
          contactNote: s.creatorContactNote,
          sharePct: creatorSharePct,
          revealedAtMs: Date.now(),
          txHash: smeta?.createTxHash ?? zeroTag,
        }
      : null;

    const partnerReveal: SyndicateRevealInfo | null = s.partnerRevealed
      ? smeta?.partnerRevealInfo ?? {
          revealAddr: s.partnerRevealAddr,
          contactNote: s.partnerContactNote,
          sharePct: partnerSharePct,
          revealedAtMs: Date.now(),
          txHash: smeta?.joinTxHash ?? zeroTag,
        }
      : null;

    const item: SyndicateSnapshot = {
      syndicateId: sid,
      status: synStatus,
      syndicateTag: hasPartner ? s.syndicateTag : null,
      displayTag: hasPartner ? formatSyndicateDisplayTag(s.syndicateTag) : `AÇIK İLAN #${sid}`,
      creatorTag: s.creatorTag,
      creatorDisplayTag: formatSingleDisplayTag(s.creatorTag),
      partnerTag: hasPartner ? s.partnerTag : null,
      partnerDisplayTag: hasPartner ? formatSingleDisplayTag(s.partnerTag) : null,
      creatorAmountMon: formatMon(s.creatorAmount),
      neededAmountMon: formatMon(s.neededAmount),
      partnerAmountMon: formatMon(s.partnerAmount),
      totalPoolMon: formatMon(s.totalPool),
      creatorSharePct,
      partnerSharePct,
      revealed: s.creatorRevealed && s.partnerRevealed,
      creatorReveal,
      partnerReveal,
      creatorWithdrawn: s.creatorWithdrawn,
      partnerWithdrawn: s.partnerWithdrawn,
      txHash: smeta?.createTxHash ?? zeroTag,
    };
    if (!hasPartner) {
      item.totalTargetMon = formatMon(targetWei);
    }
    if (smeta?.joinTxHash) {
      item.joinTxHash = smeta.joinTxHash;
    }
    syndicates.push(item);
  }

  // Reconcile leader against recorded confirmed bids so RPC lag cannot show 0.00 MON behind live bids
  let bestRecordedIdx = -1;
  let bestRecordedWei = 0n;
  for (let i = 0; i < meta.bids.length; i++) {
    const b = meta.bids[i]!;
    let wei = 0n;
    try {
      wei = parseEther(b.amountMon);
    } catch {
      wei = 0n;
    }
    if (
      wei > bestRecordedWei ||
      (wei === bestRecordedWei &&
        bestRecordedIdx >= 0 &&
        b.bidIndex >= meta.bids[bestRecordedIdx]!.bidIndex)
    ) {
      bestRecordedWei = wei;
      bestRecordedIdx = i;
    }
  }

  const bestRecorded = bestRecordedIdx >= 0 ? meta.bids[bestRecordedIdx]! : null;
  const useRecordedLeader = bestRecorded !== null && bestRecordedWei > onChain.highestBid;

  const effectiveHighestBidWei = useRecordedLeader ? bestRecordedWei : onChain.highestBid;
  const effectiveHasLeader = useRecordedLeader ? true : hasLeader;
  const effectiveHighestBidderTag = useRecordedLeader ? (bestRecorded.bidderTag as Hex) : onChain.highestBidderTag;
  const effectiveLeaderIsSyn = useRecordedLeader ? bestRecorded.isSyndicate : leaderIsSyn;
  const effectiveHighestBidderDisplay = effectiveHasLeader
    ? useRecordedLeader
      ? bestRecorded.displayTag
      : effectiveLeaderIsSyn
        ? formatSyndicateDisplayTag(effectiveHighestBidderTag, true)
        : formatSingleDisplayTag(effectiveHighestBidderTag)
    : null;

  // Update bid statuses dynamically against reconciled leader
  const bids: BidRecord[] = meta.bids.map((b, idx) => {
    let bidWei = 0n;
    try {
      bidWei = parseEther(b.amountMon);
    } catch {
      bidWei = 0n;
    }
    const isTopLeader =
      effectiveHasLeader &&
      (useRecordedLeader
        ? idx === bestRecordedIdx
        : bidWei === effectiveHighestBidWei &&
          b.bidderTag.toLowerCase() === effectiveHighestBidderTag.toLowerCase() &&
          (bestRecordedIdx < 0 || idx === bestRecordedIdx || b.bidIndex === meta.bids[bestRecordedIdx]!.bidIndex));
    return {
      ...b,
      status: isTopLeader ? (ended ? "WON" : "LEADING") : "OUTBID",
      refunded: !isTopLeader,
    };
  });

  const avgConfirmMs =
    meta.confirmSamplesMs.length > 0
      ? Math.round(meta.confirmSamplesMs.reduce((a, b) => a + b, 0) / meta.confirmSamplesMs.length)
      : 0;
  const estMonCost = Number(meta.totalGasUsed) * 100e-9; // ~100 gwei typical Monad testnet gas
  const estimatedCostUsd = (estMonCost * config.monPriceUsd).toFixed(4);

  return {
    mode: "live",
    chainId: config.chainId,
    auctionId: auctionIdNum,
    title: meta.title,
    itemDescription: meta.itemDescription,
    itemHash: onChain.itemHash,
    seller: onChain.seller,
    allowSyndicate: onChain.allowSyndicate,
    status,
    startPriceMon: formatMon(onChain.startPrice),
    minIncrementMon: formatMon(onChain.minIncrement),
    highestBidMon: formatMon(effectiveHighestBidWei),
    highestBidderTag: effectiveHasLeader ? effectiveHighestBidderTag : null,
    highestBidderDisplay: effectiveHighestBidderDisplay,
    bidCount: bids.length,
    antiSnipeWindowSec: Number(onChain.antiSnipeWindow),
    antiSnipeExtensions: meta.antiSnipeExtensions,
    endTimeUnix,
    remainingSec,
    relayerAddress: config.relayerAddress,
    explorerBaseUrl: config.explorerBaseUrl,
    bids,
    syndicates,
    claim: {
      claimed: onChain.claimed || Boolean(meta.claimTxHash),
      winnerTag: meta.claimWinnerTag ?? (onChain.claimed && hasLeader ? onChain.highestBidderTag : null),
      isSyndicate: meta.claimIsSyndicate || (onChain.claimed && leaderIsSyn),
      syndicateId: meta.claimSyndicateId ?? (onChain.claimed && leaderIsSyn ? Number(leaderSynId) : null),
      recipientAddress: meta.claimRecipient,
      claimTxHash: meta.claimTxHash,
    },
    telemetry: {
      avgConfirmMs,
      totalGasUsed: meta.totalGasUsed.toString(),
      estimatedCostUsd,
      monadBlockTimeMs: 300,
      ethCompareSec: 12,
    },
    classicComparison: DEFAULT_CLASSIC_COMPARISON,
  };
}

export async function createAuction(input: {
  title?: string;
  itemDescription?: string;
  startPriceMon?: string | number;
  minIncrementMon?: string | number;
  durationSec?: number;
  antiSnipeWindowSec?: number;
  allowSyndicate?: boolean;
}): Promise<AuctionSnapshot> {
  const title = (input.title ?? "Nadir Genesis Sanat Eseri #01").trim();
  const itemDescription = (
    input.itemDescription ??
    "Fiyat %100 şeffaf ve 0.6s senkron finality ile canlı güncellenir; teklifçilerin ve ortakların kimliği yalnızca kazanma halinde açılır."
  ).trim();
  const startPrice = parseMonToWei(input.startPriceMon ?? "0.05", "startPriceMon");
  const minIncrement = parseMonToWei(input.minIncrementMon ?? "0.02", "minIncrementMon");
  const durationSec = BigInt(Math.max(15, Math.min(3600, Math.round(Number(input.durationSec ?? 120)))));
  const antiSnipeWindow = Math.max(0, Math.min(120, Math.round(Number(input.antiSnipeWindowSec ?? 10))));
  const allowSyndicate = input.allowSyndicate !== false;
  const itemHash = keccak256(toHex(`${title}:${Date.now()}`));

  const res = await relayerSender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "createAuction",
    args: [itemHash, startPrice, minIncrement, durationSec, antiSnipeWindow, allowSyndicate],
    gas: 300_000n,
  });

  // Parse auctionId from AuctionCreated event topic[1]
  const auctionCreatedLog = res.receipt.logs.find(
    (l) => l.address.toLowerCase() === config.shadowAuctionAddress.toLowerCase() && l.topics.length >= 2,
  );
  const auctionId = auctionCreatedLog ? Number(BigInt(auctionCreatedLog.topics[1]!)) : Number(await readNextAuctionId()) - 1;

  const meta = getOrCreateMeta(auctionId);
  meta.title = title;
  meta.itemDescription = itemDescription;
  meta.createTxHash = res.hash;
  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);
  invalidateSnapshotCache(auctionId);

  return getAuctionSnapshot(auctionId);
}

export async function placeSingleBid(
  auctionIdNum: number,
  input: {
    amountMon?: string | number;
    bidAmountMon?: string | number;
    bidderTag?: string;
    ephemeralAddr?: string;
    ephemeralPrivateKey?: string;
    nonce?: number | string;
    sig?: string;
    signature?: string;
    autoFund?: boolean;
    botIndex?: number;
  },
): Promise<{ bid: BidRecord; auction: AuctionSnapshot }> {
  const auctionId = BigInt(auctionIdNum);
  const meta = getOrCreateMeta(auctionIdNum);
  const onChainBefore = await readOnChainAuction(auctionId);
  const bidAmount = parseMonToWei(input.amountMon ?? input.bidAmountMon, "amountMon");

  const onChainMin =
    onChainBefore.highestBid === 0n ? onChainBefore.startPrice : onChainBefore.highestBid + onChainBefore.minIncrement;
  let recordedHighestWei = 0n;
  for (const b of meta.bids) {
    try {
      const w = parseEther(b.amountMon);
      if (w > recordedHighestWei) recordedHighestWei = w;
    } catch {
      // ignore malformed recorded amount
    }
  }
  const recordedMin = recordedHighestWei > 0n ? recordedHighestWei + onChainBefore.minIncrement : onChainBefore.startPrice;
  const minRequired = recordedMin > onChainMin ? recordedMin : onChainMin;
  if (bidAmount < minRequired) {
    throw new Error(`Teklif tutarı güncel minimumun altında (min: ${formatMon(minRequired)} MON).`);
  }

  let ephemeralAddr: Address;
  let bidderTag: Hex;
  let nonce: bigint;
  let sig: Hex;

  const strictSig = resolveRawStrictSig(input);
  if (strictSig && input.ephemeralAddr) {
    ephemeralAddr = parseAddress(input.ephemeralAddr, "ephemeralAddr");
    bidderTag = computeBidderTag(auctionId, ephemeralAddr);
    nonce = input.nonce !== undefined ? BigInt(input.nonce) : await readTagNonce(bidderTag);
    sig = strictSig;
    if (input.autoFund !== false) {
      await ensureTagFunded(bidderTag, bidAmount, meta, input.botIndex);
    }
  } else {
    const clientKey = input.bidderTag ?? input.ephemeralAddr;
    const session = getOrCreateClientSession(meta, auctionId, clientKey, parseOptionalHexKey(input.ephemeralPrivateKey));
    ephemeralAddr = session.address;
    bidderTag = session.bidderTag;
    if (input.autoFund !== false) {
      await ensureTagFunded(bidderTag, bidAmount, meta, input.botIndex);
    }
    nonce = await readTagNonce(bidderTag);
    sig = await signPlaceBid(session.privateKey, auctionId, bidAmount, bidderTag, nonce);
  }

  const res = await relayerSender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "placeBid",
    args: [auctionId, bidAmount, bidderTag, ephemeralAddr, nonce, sig],
    gas: 320_000n,
  });

  const onChainAfter = await readOnChainAuction(auctionId);
  const extended = onChainAfter.endTime > onChainBefore.endTime;
  if (extended) meta.antiSnipeExtensions++;
  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);

  const bid: BidRecord = {
    bidIndex: meta.bids.length + 1,
    bidderTag,
    displayTag: formatSingleDisplayTag(bidderTag),
    amountMon: formatMon(bidAmount),
    timestampMs: Date.now(),
    elapsedMs: res.elapsedMs,
    txHash: res.hash,
    txFrom: res.receipt.from,
    isSyndicate: false,
    syndicateId: null,
    partnerCount: 1,
    status: "LEADING",
    refunded: false,
    extendedTimer: extended,
  };
  meta.bids.push(bid);
  meta.lastSingleWinnerTag = bidderTag;
  invalidateSnapshotCache(auctionIdNum);

  return { bid, auction: await getAuctionSnapshot(auctionIdNum) };
}

export async function createSyndicateListing(
  auctionIdNum: number,
  input: {
    creatorAmountMon: string | number;
    neededAmountMon: string | number;
    creatorTag?: string;
    creatorEph?: string;
    ephemeralAddr?: string;
    ephemeralPrivateKey?: string;
    nonce?: number | string;
    sig?: string;
    signature?: string;
    autoFund?: boolean;
    botIndex?: number;
  },
): Promise<{ syndicate: SyndicateSnapshot; auction: AuctionSnapshot }> {
  const auctionId = BigInt(auctionIdNum);
  const meta = getOrCreateMeta(auctionIdNum);
  const creatorAmount = parseMonToWei(input.creatorAmountMon, "creatorAmountMon");
  const neededAmount = parseMonToWei(input.neededAmountMon, "neededAmountMon");

  let creatorEph: Address;
  let creatorTag: Hex;
  let nonce: bigint;
  let sig: Hex;
  let session: EphemeralSession | undefined;

  const addrInput = input.creatorEph ?? input.ephemeralAddr;
  const strictSig = resolveRawStrictSig(input);
  if (strictSig && addrInput) {
    creatorEph = parseAddress(addrInput, "creatorEph");
    creatorTag = computeBidderTag(auctionId, creatorEph);
    nonce = input.nonce !== undefined ? BigInt(input.nonce) : await readTagNonce(creatorTag);
    sig = strictSig;
    if (input.autoFund !== false) {
      await ensureTagFunded(creatorTag, creatorAmount, meta, input.botIndex);
    }
  } else {
    const clientKey = input.creatorTag ?? addrInput;
    session = getOrCreateClientSession(meta, auctionId, clientKey, parseOptionalHexKey(input.ephemeralPrivateKey));
    creatorEph = session.address;
    creatorTag = session.bidderTag;
    if (input.autoFund !== false) {
      await ensureTagFunded(creatorTag, creatorAmount, meta, input.botIndex);
    }
    nonce = await readTagNonce(creatorTag);
    sig = await signCreateSyndicateListing(
      session.privateKey,
      auctionId,
      creatorEph,
      creatorAmount,
      neededAmount,
      nonce,
    );
  }

  const res = await relayerSender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "createSyndicateListing",
    args: [auctionId, creatorEph, creatorAmount, neededAmount, nonce, sig],
    gas: 360_000n,
  });

  const synLog = res.receipt.logs.find(
    (l) => l.address.toLowerCase() === config.shadowAuctionAddress.toLowerCase() && l.topics.length >= 3,
  );
  const syndicateId = synLog ? Number(BigInt(synLog.topics[2]!)) : Number(await readNextSyndicateId()) - 1;

  meta.syndicateIds.push(syndicateId);
  syndicateMetaMap.set(syndicateId, {
    syndicateId,
    auctionId: auctionIdNum,
    createTxHash: res.hash,
    creatorSession: session,
  });
  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);
  invalidateSnapshotCache(auctionIdNum);

  const auction = await getAuctionSnapshot(auctionIdNum);
  const syndicate = auction.syndicates.find((s) => s.syndicateId === syndicateId)!;
  return { syndicate, auction };
}

export async function joinSyndicate(
  auctionIdNum: number,
  syndicateIdNum: number,
  input: {
    partnerTag?: string;
    partnerEph?: string;
    ephemeralAddr?: string;
    ephemeralPrivateKey?: string;
    nonce?: number | string;
    sig?: string;
    signature?: string;
    autoFund?: boolean;
    botIndex?: number;
  } = {},
): Promise<{ syndicate: SyndicateSnapshot; auction: AuctionSnapshot }> {
  const auctionId = BigInt(auctionIdNum);
  const syndicateId = BigInt(syndicateIdNum);
  const meta = getOrCreateMeta(auctionIdNum);
  const synOnChain = await readOnChainSyndicate(syndicateId);

  let partnerEph: Address;
  let partnerTag: Hex;
  let nonce: bigint;
  let sig: Hex;
  let session: EphemeralSession | undefined;

  const addrInput = input.partnerEph ?? input.ephemeralAddr;
  const strictSig = resolveRawStrictSig(input);
  if (strictSig && addrInput) {
    partnerEph = parseAddress(addrInput, "partnerEph");
    partnerTag = computeBidderTag(auctionId, partnerEph);
    nonce = input.nonce !== undefined ? BigInt(input.nonce) : await readTagNonce(partnerTag);
    sig = strictSig;
    if (input.autoFund !== false) {
      await ensureTagFunded(partnerTag, synOnChain.neededAmount, meta, input.botIndex);
    }
  } else {
    const clientKey = input.partnerTag ?? addrInput;
    session = getOrCreateClientSession(meta, auctionId, clientKey, parseOptionalHexKey(input.ephemeralPrivateKey));
    partnerEph = session.address;
    partnerTag = session.bidderTag;
    // Prevent accidental self-join when testing both roles from same browser tab
    if (partnerTag.toLowerCase() === synOnChain.creatorTag.toLowerCase()) {
      session = createEphemeralSession(auctionId);
      meta.sessionsByTag.set(session.bidderTag.toLowerCase(), session);
      partnerEph = session.address;
      partnerTag = session.bidderTag;
    }
    if (input.autoFund !== false) {
      await ensureTagFunded(partnerTag, synOnChain.neededAmount, meta, input.botIndex);
    }
    nonce = await readTagNonce(partnerTag);
    sig = await signJoinSyndicate(session.privateKey, syndicateId, partnerEph, nonce);
  }

  const res = await relayerSender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "joinSyndicate",
    args: [syndicateId, partnerEph, nonce, sig],
    gas: 360_000n,
  });

  const existing = syndicateMetaMap.get(syndicateIdNum) ?? {
    syndicateId: syndicateIdNum,
    auctionId: auctionIdNum,
    createTxHash: res.hash,
  };
  existing.joinTxHash = res.hash;
  if (session) existing.partnerSession = session;
  syndicateMetaMap.set(syndicateIdNum, existing);
  if (!meta.syndicateIds.includes(syndicateIdNum)) meta.syndicateIds.push(syndicateIdNum);
  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);
  invalidateSnapshotCache(auctionIdNum);

  const auction = await getAuctionSnapshot(auctionIdNum);
  const syndicate = auction.syndicates.find((s) => s.syndicateId === syndicateIdNum)!;
  return { syndicate, auction };
}

function resolveMemberSession(
  auctionIdNum: number,
  syndicateIdNum: number,
  role?: "creator" | "partner",
  providedPk?: Hex,
): EphemeralSession {
  if (providedPk) return createEphemeralSession(BigInt(auctionIdNum), providedPk);
  const smeta = syndicateMetaMap.get(syndicateIdNum);
  if (role === "partner" && smeta?.partnerSession) return smeta.partnerSession;
  if (role === "creator" && smeta?.creatorSession) return smeta.creatorSession;
  if (smeta?.creatorSession) return smeta.creatorSession;
  if (smeta?.partnerSession) return smeta.partnerSession;
  throw new Error(`No stored ephemeral session for syndicate #${syndicateIdNum} (provide sig or ephemeralPrivateKey)`);
}

export async function placeSyndicateBid(
  auctionIdNum: number,
  syndicateIdNum: number,
  input: {
    amountMon?: string | number;
    bidAmountMon?: string | number;
    topUpMon?: string | number;
    role?: "creator" | "partner";
    signerTag?: string;
    signerEph?: string;
    ephemeralAddr?: string;
    ephemeralPrivateKey?: string;
    nonce?: number | string;
    sig?: string;
    signature?: string;
    autoFund?: boolean;
  },
): Promise<{ bid: BidRecord; syndicate: SyndicateSnapshot; auction: AuctionSnapshot }> {
  const auctionId = BigInt(auctionIdNum);
  const syndicateId = BigInt(syndicateIdNum);
  const meta = getOrCreateMeta(auctionIdNum);
  const bidAmount = parseMonToWei(input.amountMon ?? input.bidAmountMon, "amountMon");
  const onChainBefore = await readOnChainAuction(auctionId);

  let signerEph: Address;
  let signerTag: Hex;
  let nonce: bigint;
  let sig: Hex;

  const addrInput = input.signerEph ?? input.ephemeralAddr;
  const strictSig = resolveRawStrictSig(input);
  if (strictSig && addrInput) {
    signerEph = parseAddress(addrInput, "signerEph");
    signerTag = computeBidderTag(auctionId, signerEph);
    nonce = input.nonce !== undefined ? BigInt(input.nonce) : await readTagNonce(signerTag);
    sig = strictSig;
  } else {
    const session = resolveMemberSession(
      auctionIdNum,
      syndicateIdNum,
      input.role,
      parseOptionalHexKey(input.ephemeralPrivateKey),
    );
    signerEph = session.address;
    signerTag = session.bidderTag;

    // Optional top-up before placing joint bid
    if (input.topUpMon !== undefined && Number(input.topUpMon) > 0) {
      const addAmount = parseMonToWei(input.topUpMon, "topUpMon");
      if (input.autoFund !== false) {
        await ensureTagFunded(signerTag, addAmount, meta);
      }
      const topUpNonce = await readTagNonce(signerTag);
      const topUpSig = await signTopUpSyndicate(session.privateKey, syndicateId, signerEph, addAmount, topUpNonce);
      const topRes = await relayerSender.sendContractTx({
        to: config.shadowAuctionAddress,
        abi: shadowAuctionAbi,
        functionName: "topUpSyndicate",
        args: [syndicateId, signerEph, addAmount, topUpNonce, topUpSig],
        gas: 280_000n,
      });
      recordTelemetry(meta, topRes.elapsedMs, topRes.receipt.gasUsed);
    }

    nonce = await readTagNonce(signerTag);
    sig = await signPlaceSyndicateBid(session.privateKey, syndicateId, bidAmount, signerEph, nonce);
  }

  const res = await relayerSender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "placeSyndicateBid",
    args: [syndicateId, bidAmount, signerEph, nonce, sig],
    gas: 340_000n,
  });

  const onChainAfter = await readOnChainAuction(auctionId);
  const synOnChain = await readOnChainSyndicate(syndicateId);
  const extended = onChainAfter.endTime > onChainBefore.endTime;
  if (extended) meta.antiSnipeExtensions++;
  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);

  const bid: BidRecord = {
    bidIndex: meta.bids.length + 1,
    bidderTag: synOnChain.syndicateTag,
    displayTag: formatSyndicateDisplayTag(synOnChain.syndicateTag, true),
    amountMon: formatMon(bidAmount),
    timestampMs: Date.now(),
    elapsedMs: res.elapsedMs,
    txHash: res.hash,
    txFrom: res.receipt.from,
    isSyndicate: true,
    syndicateId: syndicateIdNum,
    partnerCount: 2,
    status: "LEADING",
    refunded: false,
    extendedTimer: extended,
  };
  meta.bids.push(bid);
  invalidateSnapshotCache(auctionIdNum);

  const auction = await getAuctionSnapshot(auctionIdNum);
  const syndicate = auction.syndicates.find((s) => s.syndicateId === syndicateIdNum)!;
  return { bid, syndicate, auction };
}

export async function claimSingleWin(
  auctionIdNum: number,
  input: {
    recipient: string;
    ephemeralAddr?: string;
    ephemeralPrivateKey?: string;
    nonce?: number | string;
    sig?: string;
    signature?: string;
  },
): Promise<{ claim: AuctionSnapshot["claim"]; auction: AuctionSnapshot }> {
  const auctionId = BigInt(auctionIdNum);
  const meta = getOrCreateMeta(auctionIdNum);
  const recipient = parseAddress(input.recipient, "recipient");
  const onChain = await readOnChainAuction(auctionId);

  let ephemeralAddr: Address;
  let nonce: bigint;
  let sig: Hex;

  const strictSig = resolveRawStrictSig(input);
  if (strictSig && input.ephemeralAddr) {
    ephemeralAddr = parseAddress(input.ephemeralAddr, "ephemeralAddr");
    const tag = computeBidderTag(auctionId, ephemeralAddr);
    nonce = input.nonce !== undefined ? BigInt(input.nonce) : await readTagNonce(tag);
    sig = strictSig;
  } else {
    const providedPk = parseOptionalHexKey(input.ephemeralPrivateKey);
    const session = providedPk
      ? createEphemeralSession(auctionId, providedPk)
      : meta.sessionsByTag.get(onChain.highestBidderTag.toLowerCase());
    if (!session) throw new Error("No stored winner session for this auction");
    ephemeralAddr = session.address;
    nonce = await readTagNonce(session.bidderTag);
    sig = await signClaimWin(session.privateKey, auctionId, ephemeralAddr, recipient, nonce);
  }

  const res = await relayerSender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "claimWin",
    args: [auctionId, ephemeralAddr, recipient, nonce, sig],
    gas: 280_000n,
  });

  meta.claimTxHash = res.hash;
  meta.claimRecipient = recipient;
  meta.claimWinnerTag = onChain.highestBidderTag;
  meta.claimIsSyndicate = false;
  meta.claimSyndicateId = null;
  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);
  invalidateSnapshotCache(auctionIdNum);

  const auction = await getAuctionSnapshot(auctionIdNum);
  return { claim: auction.claim, auction };
}

export async function revealSyndicateWin(
  auctionIdNum: number,
  syndicateIdNum: number,
  input: {
    role?: "creator" | "partner";
    revealAddr: string;
    contactNote?: string;
    signerTag?: string;
    signerEph?: string;
    ephemeralAddr?: string;
    ephemeralPrivateKey?: string;
    nonce?: number | string;
    sig?: string;
    signature?: string;
  },
): Promise<{ txHash: Hex; syndicate: SyndicateSnapshot; auction: AuctionSnapshot }> {
  const auctionId = BigInt(auctionIdNum);
  const syndicateId = BigInt(syndicateIdNum);
  const meta = getOrCreateMeta(auctionIdNum);
  const revealAddr = parseAddress(input.revealAddr, "revealAddr");
  const contactNote = (input.contactNote ?? "").trim();

  let signerEph: Address;
  let signerTag: Hex;
  let nonce: bigint;
  let sig: Hex;

  const addrInput = input.signerEph ?? input.ephemeralAddr;
  const strictSig = resolveRawStrictSig(input);
  if (strictSig && addrInput) {
    signerEph = parseAddress(addrInput, "signerEph");
    signerTag = computeBidderTag(auctionId, signerEph);
    nonce = input.nonce !== undefined ? BigInt(input.nonce) : await readTagNonce(signerTag);
    sig = strictSig;
  } else {
    const session = resolveMemberSession(
      auctionIdNum,
      syndicateIdNum,
      input.role,
      parseOptionalHexKey(input.ephemeralPrivateKey),
    );
    signerEph = session.address;
    signerTag = session.bidderTag;
    nonce = await readTagNonce(signerTag);
    sig = await signRevealSyndicate(session.privateKey, syndicateId, signerEph, revealAddr, contactNote, nonce);
  }

  const res = await relayerSender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "revealAndClaimSyndicateWin",
    args: [syndicateId, signerEph, revealAddr, contactNote, nonce, sig],
    gas: 420_000n,
  });

  const synAfter = await readOnChainSyndicate(syndicateId);
  const origTotal = synAfter.creatorAmount + synAfter.partnerAmount;
  const isCreator = signerTag.toLowerCase() === synAfter.creatorTag.toLowerCase();
  const sharePct =
    origTotal > 0n
      ? Math.round(Number(((isCreator ? synAfter.creatorAmount : synAfter.partnerAmount) * 10000n) / origTotal) / 100)
      : 50;

  const smeta = syndicateMetaMap.get(syndicateIdNum) ?? {
    syndicateId: syndicateIdNum,
    auctionId: auctionIdNum,
    createTxHash: res.hash,
  };
  const info: SyndicateRevealInfo = {
    revealAddr,
    contactNote,
    sharePct,
    revealedAtMs: Date.now(),
    txHash: res.hash,
  };
  if (isCreator) smeta.creatorRevealInfo = info;
  else smeta.partnerRevealInfo = info;
  syndicateMetaMap.set(syndicateIdNum, smeta);

  if (!meta.claimTxHash) {
    meta.claimTxHash = res.hash;
    meta.claimRecipient = revealAddr;
    meta.claimWinnerTag = synAfter.syndicateTag;
    meta.claimIsSyndicate = true;
    meta.claimSyndicateId = syndicateIdNum;
  }
  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);
  invalidateSnapshotCache(auctionIdNum);

  const auction = await getAuctionSnapshot(auctionIdNum);
  const syndicate = auction.syndicates.find((s) => s.syndicateId === syndicateIdNum)!;
  return { txHash: res.hash, syndicate, auction };
}

export async function withdrawSyndicateShare(
  auctionIdNum: number,
  syndicateIdNum: number,
  input: {
    role?: "creator" | "partner";
    recipient: string;
    signerTag?: string;
    signerEph?: string;
    ephemeralAddr?: string;
    ephemeralPrivateKey?: string;
    nonce?: number | string;
    sig?: string;
    signature?: string;
  },
): Promise<{ withdrawnMon: string; txHash: Hex; auction: AuctionSnapshot }> {
  const auctionId = BigInt(auctionIdNum);
  const syndicateId = BigInt(syndicateIdNum);
  const meta = getOrCreateMeta(auctionIdNum);
  const recipient = parseAddress(input.recipient, "recipient");
  const synBefore = await readOnChainSyndicate(syndicateId);

  let signerEph: Address;
  let signerTag: Hex;
  let nonce: bigint;
  let sig: Hex;

  const addrInput = input.signerEph ?? input.ephemeralAddr;
  const strictSig = resolveRawStrictSig(input);
  if (strictSig && addrInput) {
    signerEph = parseAddress(addrInput, "signerEph");
    signerTag = computeBidderTag(auctionId, signerEph);
    nonce = input.nonce !== undefined ? BigInt(input.nonce) : await readTagNonce(signerTag);
    sig = strictSig;
  } else {
    const session = resolveMemberSession(
      auctionIdNum,
      syndicateIdNum,
      input.role,
      parseOptionalHexKey(input.ephemeralPrivateKey),
    );
    signerEph = session.address;
    signerTag = session.bidderTag;
    nonce = await readTagNonce(signerTag);
    sig = await signWithdrawSyndicateShare(session.privateKey, syndicateId, signerEph, recipient, nonce);
  }

  const isCreator = signerTag.toLowerCase() === synBefore.creatorTag.toLowerCase();
  const payout = isCreator ? synBefore.creatorAmount : synBefore.partnerAmount;

  const res = await relayerSender.sendContractTx({
    to: config.shadowAuctionAddress,
    abi: shadowAuctionAbi,
    functionName: "withdrawSyndicateShare",
    args: [syndicateId, signerEph, recipient, nonce, sig],
    gas: 280_000n,
  });

  recordTelemetry(meta, res.elapsedMs, res.receipt.gasUsed);
  invalidateSnapshotCache(auctionIdNum);
  const auction = await getAuctionSnapshot(auctionIdNum);
  return { withdrawnMon: formatMon(payout), txHash: res.hash, auction };
}

/**
 * Runs a real Monad Testnet bidding war among 4 anonymous ephemeral bots:
 * - Funds 4 fresh ephemeral tags in parallel from BOT[0..3]
 * - Places 3 single bids (showing atomic outbid refunds)
 * - If allowSyndicate is true: opens Syndicate #1, partner joins in ~0.6s,
 *   places the winning joint bid, AND opens an extra OPEN_LISTING on the board.
 */
export async function runDemoWar(auctionIdNum: number): Promise<AuctionSnapshot> {
  const auctionId = BigInt(auctionIdNum);
  const meta = getOrCreateMeta(auctionIdNum);
  const onChain = await readOnChainAuction(auctionId);
  if (onChain.seller === "0x0000000000000000000000000000000000000000") {
    throw new Error(`Auction #${auctionIdNum} not found`);
  }

  const inc = onChain.minIncrement;
  const baseBid = onChain.highestBid > 0n ? onChain.highestBid + inc : onChain.startPrice;

  // Step levels for dramatic bidding war
  const b1 = baseBid;
  const b2 = b1 + inc;
  const b3 = b2 + inc;
  const b4 = b3 + inc; // winning syndicate bid (if allowSyndicate) or bot bid

  // Create 4 fresh ephemeral identities
  const botSessions = [0, 1, 2, 3].map(() => {
    const s = createEphemeralSession(auctionId);
    meta.sessionsByTag.set(s.bidderTag.toLowerCase(), s);
    return s;
  });

  // Amounts needed per bot (all modest for Monad Testnet wallets)
  const synShareCreator = (b4 + inc) / 2n;
  const synSharePartner = (b4 + inc) - synShareCreator;
  const openListingAmt = b1;

  const fundTargets = onChain.allowSyndicate
    ? [b3 + openListingAmt, b2, synShareCreator, synSharePartner]
    : [b3, b2, b4, b1];

  // Fund all 4 ephemeral tags in parallel (4 distinct bot wallets -> zero nonce collision!)
  await Promise.all(
    botSessions.map((s, i) => ensureTagFunded(s.bidderTag, fundTargets[i]!, meta, i)),
  );

  // Single bids via Relayer (tx.from == relayerAddress)
  await placeSingleBid(auctionIdNum, {
    amountMon: formatEther(b1),
    ephemeralPrivateKey: botSessions[0]!.privateKey,
    autoFund: false,
  });
  await sleep(250);

  await placeSingleBid(auctionIdNum, {
    amountMon: formatEther(b2),
    ephemeralPrivateKey: botSessions[1]!.privateKey,
    autoFund: false,
  });
  await sleep(250);

  if (onChain.allowSyndicate) {
    // Bot 3 lists a syndicate, Bot 4 joins it (~0.6s)
    const { syndicate: activeSyn } = await createSyndicateListing(auctionIdNum, {
      creatorAmountMon: formatEther(synShareCreator),
      neededAmountMon: formatEther(synSharePartner),
      ephemeralPrivateKey: botSessions[2]!.privateKey,
      autoFund: false,
    });
    await sleep(200);

    await joinSyndicate(auctionIdNum, activeSyn.syndicateId, {
      ephemeralPrivateKey: botSessions[3]!.privateKey,
      autoFund: false,
    });
    await sleep(200);

    // Bot 1 raises single bid before syndicate strikes
    await placeSingleBid(auctionIdNum, {
      amountMon: formatEther(b3),
      ephemeralPrivateKey: botSessions[0]!.privateKey,
      autoFund: false,
    });
    await sleep(200);

    // Syndicate strikes with joint bid!
    await placeSyndicateBid(auctionIdNum, activeSyn.syndicateId, {
      amountMon: formatEther(b4),
      role: "creator",
      autoFund: false,
    });

    // Leave 1 open listing on the board for live UI "Ortak Ol (0.6s)" button!
    await createSyndicateListing(auctionIdNum, {
      creatorAmountMon: formatEther(openListingAmt),
      neededAmountMon: formatEther(b2),
      ephemeralPrivateKey: botSessions[0]!.privateKey,
      autoFund: false,
    });
  } else {
    await placeSingleBid(auctionIdNum, {
      amountMon: formatEther(b3),
      ephemeralPrivateKey: botSessions[0]!.privateKey,
      autoFund: false,
    });
    await sleep(250);
    await placeSingleBid(auctionIdNum, {
      amountMon: formatEther(b4),
      ephemeralPrivateKey: botSessions[2]!.privateKey,
      autoFund: false,
    });
  }

  return getAuctionSnapshot(auctionIdNum);
}

export { computeBidderTag, computeSyndicateTag };

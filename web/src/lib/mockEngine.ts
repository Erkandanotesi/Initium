import mockSeed from '@shared/mock-auction.json';
import type {
  AuctionSnapshot,
  BidRecord,
  CreateAuctionInput,
  EphemeralIdentity,
  SyndicateRecord,
} from '../types/initium';
import { shortSealFromTag } from './ephemeralWallet';

function cloneSnapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function parseMon(value: string): number {
  const parsed = Number.parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatMon(value: number): string {
  const safe = Math.max(0, value);
  return safe.toFixed(2);
}

function makeMockTxHash(seedNum: number): string {
  const hex = Math.abs(Math.floor(seedNum)).toString(16).padStart(4, '0');
  return `0x${'0'.repeat(60)}${hex.slice(-4)}`;
}

function makePseudoBytes32(label: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let out = '';
  let round = 0;
  while (out.length < 64) {
    const str = `${label}:${round}`;
    for (let i = 0; i < str.length; i += 1) {
      h1 = Math.imul(h1 ^ str.charCodeAt(i), 16777619);
      h2 = Math.imul(h2 ^ (str.charCodeAt(i) + round), 2246822507);
    }
    out += (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
    round += 1;
  }
  return `0x${out.slice(0, 64)}`;
}

function randomConfirmMs(): number {
  return 530 + Math.floor(Math.random() * 91); // 530–620 ms
}

function recomputeTelemetry(snapshot: AuctionSnapshot, newConfirmMs: number, gasDelta = 96400): void {
  const count = Math.max(1, snapshot.bids.length);
  const prevTotalMs = snapshot.telemetry.avgConfirmMs * Math.max(0, count - 1);
  const avgConfirmMs = Math.round((prevTotalMs + newConfirmMs) / count);
  const nextGas = BigInt(snapshot.telemetry.totalGasUsed || '0') + BigInt(gasDelta);
  const estUsd = Number(nextGas) * 0.0000000103;
  snapshot.telemetry = {
    ...snapshot.telemetry,
    avgConfirmMs,
    totalGasUsed: nextGas.toString(),
    estimatedCostUsd: estUsd.toFixed(3),
  };
}

export function getMinNextBid(snapshot: AuctionSnapshot): number {
  const highest = parseMon(snapshot.highestBidMon);
  const start = parseMon(snapshot.startPriceMon);
  const inc = parseMon(snapshot.minIncrementMon);
  if (snapshot.bidCount === 0 || highest <= 0) {
    return Number(start.toFixed(4));
  }
  return Number((highest + inc).toFixed(4));
}

export const SHARED_MOCK_STORAGE_KEY = 'initium_shared_auction_v1';

export function loadSharedMockSnapshot(): AuctionSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SHARED_MOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuctionSnapshot>;
    if (
      parsed &&
      typeof parsed.auctionId === 'number' &&
      Array.isArray(parsed.bids) &&
      Array.isArray(parsed.syndicates)
    ) {
      return parsed as AuctionSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSharedMockSnapshot(snapshot: AuctionSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHARED_MOCK_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota/sandbox issues.
  }
}

export function clearSharedMockSnapshot(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SHARED_MOCK_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function getInitialMockSnapshot(): AuctionSnapshot {
  const snap = cloneSnapshot(mockSeed) as AuctionSnapshot;
  const nowSec = Math.floor(Date.now() / 1000);
  const initialRemaining = Math.max(30, snap.remainingSec || 30);
  const hasRealHash = snap.bids.some((b) => !/^0x0+[0-9a-f]{0,4}$/i.test(b.txHash));
  snap.mode = hasRealHash ? 'recorded-live' : 'mock';
  snap.status = 'LIVE';
  snap.remainingSec = initialRemaining;
  snap.endTimeUnix = nowSec + initialRemaining;
  return snap;
}

export function getRecordedReplaySnapshot(): AuctionSnapshot {
  const snap = cloneSnapshot(mockSeed) as AuctionSnapshot;
  const nowSec = Math.floor(Date.now() / 1000);
  const hasRealHash = snap.bids.some((b) => !/^0x0+[0-9a-f]{0,4}$/i.test(b.txHash));
  snap.mode = hasRealHash ? 'recorded-live' : 'mock';
  snap.status = 'LIVE';
  const remaining = Math.max(30, snap.remainingSec || 30);
  snap.remainingSec = remaining;
  snap.endTimeUnix = nowSec + remaining;
  return snap;
}

export function createMockAuction(input: CreateAuctionInput, currentId = 1): AuctionSnapshot {
  const base = cloneSnapshot(mockSeed) as AuctionSnapshot;
  const nowSec = Math.floor(Date.now() / 1000);
  const durationSec = Math.max(15, Math.min(3600, Math.round(input.durationSec || 60)));
  const antiSnipeWindowSec = Math.max(5, Math.min(60, Math.round(input.antiSnipeWindowSec || 10)));

  return {
    ...base,
    mode: 'mock',
    auctionId: currentId + 1,
    title: input.title.trim() || `Anonim Canlı Müzayede #${currentId + 1}`,
    itemDescription:
      input.itemDescription?.trim() ||
      'Fiyat %100 şeffaf ve ~0.6s finality ile canlı güncellenir; teklifçilerin ve ortakların kimliği yalnızca kazanma halinde açılır.',
    itemHash: makePseudoBytes32(`item:${currentId + 1}:${Date.now()}`),
    allowSyndicate: input.allowSyndicate,
    status: 'LIVE',
    startPriceMon: formatMon(parseMon(input.startPriceMon) || 0.1),
    minIncrementMon: formatMon(parseMon(input.minIncrementMon) || 0.05),
    highestBidMon: '0.00',
    highestBidderTag: null,
    highestBidderDisplay: 'Henüz teklif yok',
    bidCount: 0,
    antiSnipeWindowSec,
    antiSnipeExtensions: 0,
    endTimeUnix: nowSec + durationSec,
    remainingSec: durationSec,
    bids: [],
    syndicates: [],
    claim: {
      claimed: false,
      winnerTag: null,
      isSyndicate: false,
      syndicateId: null,
      recipientAddress: null,
      claimTxHash: null,
    },
    telemetry: {
      avgConfirmMs: 0,
      totalGasUsed: '142000',
      estimatedCostUsd: '0.001',
      monadBlockTimeMs: 300,
      ethCompareSec: 12,
    },
  };
}

export function toggleMockAllowSyndicate(
  snapshot: AuctionSnapshot,
  allowSyndicate: boolean,
): AuctionSnapshot {
  const next = cloneSnapshot(snapshot);
  next.allowSyndicate = allowSyndicate;
  return next;
}

export function finalizeMockAuctionNow(snapshot: AuctionSnapshot): AuctionSnapshot {
  const next = cloneSnapshot(snapshot);
  const nowSec = Math.floor(Date.now() / 1000);
  next.status = 'ENDED';
  next.remainingSec = 0;
  next.endTimeUnix = nowSec;
  next.syndicates = next.syndicates.map((syn) => {
    if (syn.status === 'OPEN_LISTING' || syn.status === 'CANCELLED') {
      return syn;
    }
    const isWinner = Boolean(syn.syndicateTag && syn.syndicateTag === next.highestBidderTag);
    return {
      ...syn,
      status: isWinner ? 'WON' : 'LOST',
    };
  });
  return next;
}

export function placeMockBid(
  snapshot: AuctionSnapshot,
  amountMonStr: string,
  identity: { bidderTag: string; displayTag: string },
  options?: { elapsedMs?: number; txHash?: string },
): { ok: boolean; bid: BidRecord; auction: AuctionSnapshot } {
  if (snapshot.status !== 'LIVE') {
    throw new Error('Açık artırma sona erdi; yeni teklif verilemez.');
  }
  const amount = parseMon(amountMonStr);
  const minRequired = getMinNextBid(snapshot);
  if (amount + 1e-9 < minRequired) {
    throw new Error(`Minimum geçerli teklif ${formatMon(minRequired)} MON olmalıdır.`);
  }

  const next = cloneSnapshot(snapshot);
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const remainingNow = Math.max(0, next.endTimeUnix - nowSec);
  const shouldExtend = remainingNow <= next.antiSnipeWindowSec;

  // Mark previous leading bids as outbid + atomically refunded
  next.bids = next.bids.map((b) =>
    b.status === 'LEADING'
      ? { ...b, status: 'OUTBID', refunded: true }
      : b,
  );

  // Release previously leading syndicate back to ACTIVE_OUTBID (pool stays intact!)
  next.syndicates = next.syndicates.map((s) =>
    s.status === 'ACTIVE_LEADING'
      ? { ...s, status: 'ACTIVE_OUTBID' }
      : s,
  );

  if (shouldExtend) {
    next.endTimeUnix = next.endTimeUnix + next.antiSnipeWindowSec;
    next.remainingSec = Math.max(0, next.endTimeUnix - nowSec);
    next.antiSnipeExtensions += 1;
  } else {
    next.remainingSec = remainingNow;
  }

  const confirmMs = options?.elapsedMs ?? randomConfirmMs();
  const bidIndex = next.bids.length + 1;
  const bid: BidRecord = {
    bidIndex,
    bidderTag: identity.bidderTag,
    displayTag: identity.displayTag,
    amountMon: formatMon(amount),
    timestampMs: nowMs,
    elapsedMs: confirmMs,
    txHash: options?.txHash ?? makeMockTxHash(100 + bidIndex),
    txFrom: next.relayerAddress,
    isSyndicate: false,
    syndicateId: null,
    partnerCount: 1,
    status: 'LEADING',
    refunded: false,
    extendedTimer: shouldExtend,
  };

  next.bids.push(bid);
  next.bidCount = next.bids.length;
  next.highestBidMon = bid.amountMon;
  next.highestBidderTag = bid.bidderTag;
  next.highestBidderDisplay = bid.displayTag;
  recomputeTelemetry(next, confirmMs, 94200);

  return { ok: true, bid, auction: next };
}

export function createMockSyndicateListing(
  snapshot: AuctionSnapshot,
  creatorAmountMonStr: string,
  neededAmountMonStr: string,
  identity: { bidderTag: string; displayTag: string },
  options?: { txHash?: string },
): { ok: boolean; syndicate: SyndicateRecord; auction: AuctionSnapshot } {
  if (!snapshot.allowSyndicate) {
    throw new Error('Satıcı bu açık artırmada ortaklık seçeneğini kapattı (allowSyndicate = false).');
  }
  if (snapshot.status !== 'LIVE') {
    throw new Error('Sona eren açık artırmada ortaklık ilanı açılamaz.');
  }
  const creatorAmt = parseMon(creatorAmountMonStr);
  const neededAmt = parseMon(neededAmountMonStr);
  if (creatorAmt <= 0 || neededAmt <= 0) {
    throw new Error('Kendi payınız ve aranan ortak payı 0\'dan büyük olmalıdır.');
  }

  const next = cloneSnapshot(snapshot);
  const nextId =
    next.syndicates.reduce((max, s) => Math.max(max, s.syndicateId), 0) + 1;
  const targetTotal = creatorAmt + neededAmt;
  const creatorSharePct = Math.round((creatorAmt / targetTotal) * 100);
  const partnerSharePct = 100 - creatorSharePct;

  const syndicate: SyndicateRecord = {
    syndicateId: nextId,
    status: 'OPEN_LISTING',
    syndicateTag: null,
    displayTag: `AÇIK İLAN #${nextId}`,
    creatorTag: identity.bidderTag,
    creatorDisplayTag: identity.displayTag,
    partnerTag: null,
    partnerDisplayTag: null,
    creatorAmountMon: formatMon(creatorAmt),
    neededAmountMon: formatMon(neededAmt),
    partnerAmountMon: '0.00',
    totalPoolMon: formatMon(creatorAmt),
    totalTargetMon: formatMon(targetTotal),
    creatorSharePct,
    partnerSharePct,
    revealed: false,
    creatorReveal: null,
    partnerReveal: null,
    txHash: options?.txHash ?? makeMockTxHash(200 + nextId),
  };

  next.syndicates.push(syndicate);
  recomputeTelemetry(next, randomConfirmMs(), 118500);
  return { ok: true, syndicate, auction: next };
}

export function joinMockSyndicate(
  snapshot: AuctionSnapshot,
  syndicateId: number,
  identity: { bidderTag: string; displayTag: string },
  options?: { syndicateTag?: string; txHash?: string },
): { ok: boolean; syndicate: SyndicateRecord; auction: AuctionSnapshot } {
  if (!snapshot.allowSyndicate) {
    throw new Error('Bu açık artırmada ortaklık kapalı.');
  }
  if (snapshot.status !== 'LIVE') {
    throw new Error('Sona eren açık artırmada ortaklık kurulamaz.');
  }

  const next = cloneSnapshot(snapshot);
  const idx = next.syndicates.findIndex((s) => s.syndicateId === syndicateId);
  if (idx === -1) {
    throw new Error('Ortaklık ilanı bulunamadı.');
  }
  const target = next.syndicates[idx];
  if (target.status !== 'OPEN_LISTING' || target.partnerTag) {
    throw new Error('Bu ortaklık ilanı zaten eşleşmiş veya iptal edilmiş.');
  }
  if (target.creatorTag === identity.bidderTag) {
    throw new Error('Kendi açtığınız ilana ortak olamazsınız — önce yeni bir anonim mühür üretebilirsiniz.');
  }

  const creatorAmt = parseMon(target.creatorAmountMon);
  const partnerAmt = parseMon(target.neededAmountMon);
  const totalPool = creatorAmt + partnerAmt;
  const creatorSharePct = Math.round((creatorAmt / totalPool) * 100);
  const partnerSharePct = 100 - creatorSharePct;

  const syndicateTag =
    options?.syndicateTag ??
    makePseudoBytes32(`syn:${next.auctionId}:${syndicateId}:${target.creatorTag}:${identity.bidderTag}`);
  const sealCode = shortSealFromTag(syndicateTag);

  const updated: SyndicateRecord = {
    ...target,
    status: 'ACTIVE',
    syndicateTag,
    displayTag: `ORTAK MÜHÜR #${sealCode}`,
    partnerTag: identity.bidderTag,
    partnerDisplayTag: identity.displayTag,
    partnerAmountMon: formatMon(partnerAmt),
    totalPoolMon: formatMon(totalPool),
    totalTargetMon: formatMon(totalPool),
    creatorSharePct,
    partnerSharePct,
    txHash: options?.txHash ?? makeMockTxHash(300 + syndicateId),
  };

  next.syndicates[idx] = updated;
  recomputeTelemetry(next, randomConfirmMs(), 126000);
  return { ok: true, syndicate: updated, auction: next };
}

export function placeMockSyndicateBid(
  snapshot: AuctionSnapshot,
  syndicateId: number,
  bidAmountMonStr: string,
  topUpMonStr: string | undefined,
  identity: { bidderTag: string },
  options?: { elapsedMs?: number; txHash?: string },
): { ok: boolean; bid: BidRecord; syndicate: SyndicateRecord; auction: AuctionSnapshot } {
  if (snapshot.status !== 'LIVE') {
    throw new Error('Açık artırma sona erdi; ortak teklif verilemez.');
  }

  const next = cloneSnapshot(snapshot);
  const idx = next.syndicates.findIndex((s) => s.syndicateId === syndicateId);
  if (idx === -1) {
    throw new Error('Ortaklık bulunamadı.');
  }
  const syn = { ...next.syndicates[idx] };
  if (!syn.syndicateTag || syn.status === 'OPEN_LISTING' || syn.status === 'CANCELLED') {
    throw new Error('Önce bir ortağın ilanı kabul etmesi gerekiyor.');
  }

  const topUp = parseMon(topUpMonStr || '0');
  let creatorAmt = parseMon(syn.creatorAmountMon);
  let partnerAmt = parseMon(syn.partnerAmountMon);
  if (topUp > 0) {
    if (identity.bidderTag === syn.partnerTag) {
      partnerAmt += topUp;
    } else {
      creatorAmt += topUp;
    }
    const newPool = creatorAmt + partnerAmt;
    syn.creatorAmountMon = formatMon(creatorAmt);
    syn.partnerAmountMon = formatMon(partnerAmt);
    syn.totalPoolMon = formatMon(newPool);
    syn.totalTargetMon = formatMon(newPool);
    syn.creatorSharePct = Math.round((creatorAmt / newPool) * 100);
    syn.partnerSharePct = 100 - syn.creatorSharePct;
  }

  const totalPool = parseMon(syn.totalPoolMon);
  const bidAmount = parseMon(bidAmountMonStr);
  const minRequired = getMinNextBid(next);

  if (bidAmount + 1e-9 < minRequired) {
    throw new Error(`Minimum geçerli ortak teklif ${formatMon(minRequired)} MON olmalıdır.`);
  }
  if (bidAmount - 1e-9 > totalPool) {
    throw new Error(
      `Birleşik havuz (${formatMon(totalPool)} MON) yetersiz. Pay artırımı (top-up) ekleyerek teklifi büyütebilirsiniz.`,
    );
  }

  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const remainingNow = Math.max(0, next.endTimeUnix - nowSec);
  const shouldExtend = remainingNow <= next.antiSnipeWindowSec;

  next.bids = next.bids.map((b) =>
    b.status === 'LEADING' ? { ...b, status: 'OUTBID', refunded: true } : b,
  );
  next.syndicates = next.syndicates.map((s) =>
    s.syndicateId === syndicateId
      ? { ...syn, status: 'ACTIVE_LEADING' }
      : s.status === 'ACTIVE_LEADING'
        ? { ...s, status: 'ACTIVE_OUTBID' }
        : s,
  );

  if (shouldExtend) {
    next.endTimeUnix = next.endTimeUnix + next.antiSnipeWindowSec;
    next.remainingSec = Math.max(0, next.endTimeUnix - nowSec);
    next.antiSnipeExtensions += 1;
  } else {
    next.remainingSec = remainingNow;
  }

  const confirmMs = options?.elapsedMs ?? randomConfirmMs();
  const bidIndex = next.bids.length + 1;
  const jointDisplayTag = `${syn.displayTag} · 2 Ortak`;
  const bid: BidRecord = {
    bidIndex,
    bidderTag: syn.syndicateTag,
    displayTag: jointDisplayTag,
    amountMon: formatMon(bidAmount),
    timestampMs: nowMs,
    elapsedMs: confirmMs,
    txHash: options?.txHash ?? makeMockTxHash(400 + bidIndex),
    txFrom: next.relayerAddress,
    isSyndicate: true,
    syndicateId: syn.syndicateId,
    partnerCount: 2,
    status: 'LEADING',
    refunded: false,
    extendedTimer: shouldExtend,
  };

  next.bids.push(bid);
  next.bidCount = next.bids.length;
  next.highestBidMon = bid.amountMon;
  next.highestBidderTag = bid.bidderTag;
  next.highestBidderDisplay = jointDisplayTag;
  recomputeTelemetry(next, confirmMs, 112800);

  return { ok: true, bid, syndicate: next.syndicates[idx], auction: next };
}

export function revealMockSyndicateWin(
  snapshot: AuctionSnapshot,
  syndicateId: number,
  revealAddr: string,
  contactNote: string,
  identity: { bidderTag: string },
): { ok: boolean; syndicate: SyndicateRecord; auction: AuctionSnapshot } {
  const next = cloneSnapshot(snapshot);
  const idx = next.syndicates.findIndex((s) => s.syndicateId === syndicateId);
  if (idx === -1) {
    throw new Error('Ortaklık bulunamadı.');
  }
  const syn = { ...next.syndicates[idx] };
  if (next.status !== 'ENDED') {
    throw new Error('Kimlikler yalnızca açık artırma bittikten sonra açılabilir.');
  }
  if (!syn.syndicateTag || syn.syndicateTag !== next.highestBidderTag) {
    throw new Error('Sadece kazanan ortaklık karşılıklı kimlik açabilir. Kaybedenler ömür boyu anonim kalır.');
  }

  const nowMs = Date.now();
  const cleanAddr = revealAddr.trim() || '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
  const cleanNote = contactNote.trim() || '@initium_kazanan · Ortaklık tescil onayı';
  const txHash = makeMockTxHash(500 + syndicateId);

  const partnerAddr = '0x71A9c284e51B7F0d19a4C8D0b5e4321c90824E82';
  const partnerNote = `@monad_ortak · %${syn.partnerSharePct} ortaklık & teslimat onayı`;

  const callerIsPartner = identity.bidderTag === syn.partnerTag;

  if (callerIsPartner) {
    syn.partnerReveal = {
      revealAddr: cleanAddr,
      contactNote: cleanNote,
      sharePct: syn.partnerSharePct,
      txHash,
      revealedAtMs: nowMs,
    };
    syn.creatorReveal = syn.creatorReveal ?? {
      revealAddr: partnerAddr,
      contactNote: `@monad_kurucu · %${syn.creatorSharePct} ortaklık & teslimat onayı`,
      sharePct: syn.creatorSharePct,
      txHash: makeMockTxHash(550 + syndicateId),
      revealedAtMs: nowMs + 610,
    };
  } else {
    syn.creatorReveal = {
      revealAddr: cleanAddr,
      contactNote: cleanNote,
      sharePct: syn.creatorSharePct,
      txHash,
      revealedAtMs: nowMs,
    };
    syn.partnerReveal = syn.partnerReveal ?? {
      revealAddr: partnerAddr,
      contactNote: partnerNote,
      sharePct: syn.partnerSharePct,
      txHash: makeMockTxHash(550 + syndicateId),
      revealedAtMs: nowMs + 610,
    };
  }

  syn.revealed = true;
  syn.status = 'WON';
  next.syndicates[idx] = syn;
  next.claim = {
    claimed: true,
    winnerTag: syn.syndicateTag,
    isSyndicate: true,
    syndicateId: syn.syndicateId,
    recipientAddress: cleanAddr,
    claimTxHash: txHash,
  };
  recomputeTelemetry(next, 585, 134000);

  return { ok: true, syndicate: syn, auction: next };
}

export function withdrawMockSyndicateShare(
  snapshot: AuctionSnapshot,
  syndicateId: number,
  recipient: string,
  identity: { bidderTag: string },
): { ok: boolean; withdrawnMon: string; txHash: string; auction: AuctionSnapshot } {
  const next = cloneSnapshot(snapshot);
  const idx = next.syndicates.findIndex((s) => s.syndicateId === syndicateId);
  if (idx === -1) {
    throw new Error('Ortaklık bulunamadı.');
  }
  const syn = { ...next.syndicates[idx] };
  if (syn.syndicateTag && syn.syndicateTag === next.highestBidderTag) {
    throw new Error('Lider/kazanan ortaklık payı kilitlidir; çekilemez.');
  }
  if (!recipient.trim()) {
    throw new Error('Lütfen iade için temiz bir cüzdan adresi girin.');
  }

  const isPartner = identity.bidderTag === syn.partnerTag;
  const withdrawnMon = isPartner ? syn.partnerAmountMon : syn.creatorAmountMon;
  const txHash = makeMockTxHash(600 + syndicateId);

  if (syn.status === 'OPEN_LISTING') {
    syn.status = 'CANCELLED';
    syn.creatorWithdrawn = true;
  } else {
    if (isPartner) {
      syn.partnerWithdrawn = true;
    } else {
      syn.creatorWithdrawn = true;
    }
    if (next.status === 'ENDED') {
      syn.status = 'LOST';
    }
  }

  next.syndicates[idx] = syn;
  recomputeTelemetry(next, randomConfirmMs(), 68400);

  return { ok: true, withdrawnMon, txHash, auction: next };
}

export function claimMockSingleWin(
  snapshot: AuctionSnapshot,
  recipient: string,
): { ok: boolean; claim: AuctionSnapshot['claim']; auction: AuctionSnapshot } {
  const next = cloneSnapshot(snapshot);
  if (next.status !== 'ENDED') {
    throw new Error('Açık artırma bitmeden teslim alınamaz.');
  }
  if (!recipient.trim()) {
    throw new Error('Temiz alıcı adresi gereklidir.');
  }
  const txHash = makeMockTxHash(701);
  next.claim = {
    claimed: true,
    winnerTag: next.highestBidderTag,
    isSyndicate: false,
    syndicateId: null,
    recipientAddress: recipient.trim(),
    claimTxHash: txHash,
  };
  return { ok: true, claim: next.claim, auction: next };
}

export interface DemoWarStep {
  delayMs: number;
  label: string;
  apply: (snapshot: AuctionSnapshot) => AuctionSnapshot;
}

export function buildMockDemoWarSteps(userIdentity: EphemeralIdentity): DemoWarStep[] {
  const bot1 = {
    bidderTag: '0x3b12c4e8a9012f7d4c56e89a01b2c3d4e5f60718293a4b5c6d7e8f9012a33b12',
    displayTag: 'GİZLİ MÜHÜR #3B12',
  };
  const bot2 = {
    bidderTag: '0x7e90a1b2c3d4e5f60718293a4b5c6d7e8f9012a3b4c5d6e7f8091a2b3c4d7e90',
    displayTag: 'GİZLİ MÜHÜR #7E90',
  };
  const bot3 = {
    bidderTag: '0x5d44f0e1d2c3b4a5968778695a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f5d44',
    displayTag: 'GİZLİ MÜHÜR #5D44',
  };
  const bot4 = {
    bidderTag: '0x8a4f2c91b7e053d6a1f482c9e703b5d16a9f4c28e1b07d3a5c8f29e4b6d10a4f',
    displayTag: 'GİZLİ MÜHÜR #8A4F',
  };
  const partnerBot = {
    bidderTag: '0x4f77b2d1c8e90a3456b789c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c84f77',
    displayTag: 'GİZLİ MÜHÜR #4F77',
  };

  return [
    {
      delayMs: 700,
      label: 'Bot 1 · 0.15 MON anonim teklif (~590 ms)',
      apply: (snap) => placeMockBid(snap, '0.15', bot1, { elapsedMs: 590, txHash: makeMockTxHash(101) }).auction,
    },
    {
      delayMs: 800,
      label: 'Bot 2 · 0.25 MON anonim teklif (~540 ms)',
      apply: (snap) => placeMockBid(snap, '0.25', bot2, { elapsedMs: 540, txHash: makeMockTxHash(102) }).auction,
    },
    {
      delayMs: 800,
      label: 'Bot 3 · 0.30 MON anonim teklif (~610 ms)',
      apply: (snap) => placeMockBid(snap, '0.30', bot3, { elapsedMs: 610, txHash: makeMockTxHash(103) }).auction,
    },
    {
      delayMs: 900,
      label: 'Ortaklık Panosu · 0.25 + 0.25 MON ilan açıldı',
      apply: (snap) =>
        createMockSyndicateListing(snap, '0.25', '0.25', bot4, { txHash: makeMockTxHash(201) }).auction,
    },
    {
      delayMs: 900,
      label: '0.6s Eşleşme · ORTAK MÜHÜR #9C21 oluştu',
      apply: (snap) =>
        joinMockSyndicate(snap, 1, partnerBot, {
          syndicateTag: '0x9c21d4a8f0b17e63c2d58a90e4b1c3d7f6a82e91b0c4d5e6f7a8b9c0d1e29c21',
          txHash: makeMockTxHash(201),
        }).auction,
    },
    {
      delayMs: 850,
      label: 'Bot 1 · 0.40 MON son saniye baskısı (+10s Anti-Snipe)',
      apply: (snap) => {
        const s = cloneSnapshot(snap);
        const nowSec = Math.floor(Date.now() / 1000);
        if (s.endTimeUnix - nowSec > s.antiSnipeWindowSec) {
          s.endTimeUnix = nowSec + 8;
          s.remainingSec = 8;
        }
        return placeMockBid(s, '0.40', bot1, { elapsedMs: 570, txHash: makeMockTxHash(104) }).auction;
      },
    },
    {
      delayMs: 950,
      label: 'ORTAK MÜHÜR #9C21 · 0.45 MON ortak teklifle lider!',
      apply: (snap) => {
        const afterBid = placeMockSyndicateBid(snap, 1, '0.45', '0', bot4, {
          elapsedMs: 590,
          txHash: makeMockTxHash(105),
        }).auction;
        // Also leave a fresh open listing ready for the user to join in 1 click!
        if (afterBid.allowSyndicate && !afterBid.syndicates.some((s) => s.status === 'OPEN_LISTING')) {
          return createMockSyndicateListing(
            afterBid,
            '0.20',
            '0.25',
            bot3.bidderTag === userIdentity.bidderTag ? bot2 : bot3,
            { txHash: makeMockTxHash(202) },
          ).auction;
        }
        return afterBid;
      },
    },
  ];
}

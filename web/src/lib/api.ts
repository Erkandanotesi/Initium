import deploymentsJson from '@shared/deployments.json';
import type {
  AuctionSnapshot,
  BidRecord,
  CreateAuctionInput,
  DeploymentsConfig,
  HealthResponse,
  SignedEphemeralPayload,
  SyndicateRecord,
} from '../types/initium';

const deployments = deploymentsJson as DeploymentsConfig;
import {
  claimMockSingleWin,
  createMockAuction,
  createMockSyndicateListing,
  getInitialMockSnapshot,
  getRecordedReplaySnapshot,
  joinMockSyndicate,
  placeMockBid,
  placeMockSyndicateBid,
  parseMon,
  revealMockSyndicateWin,
  withdrawMockSyndicateShare,
} from './mockEngine';

function reconcileSnapshot(snap: AuctionSnapshot): AuctionSnapshot {
  if (!snap.bids || snap.bids.length === 0) {
    return snap;
  }
  let topBid = snap.bids[0]!;
  let topAmount = parseMon(topBid.amountMon);
  for (let i = 1; i < snap.bids.length; i++) {
    const candidate = snap.bids[i]!;
    const amount = parseMon(candidate.amountMon);
    if (
      amount > topAmount + 1e-9 ||
      (Math.abs(amount - topAmount) <= 1e-9 && candidate.bidIndex > topBid.bidIndex)
    ) {
      topBid = candidate;
      topAmount = amount;
    }
  }
  if (topAmount > parseMon(snap.highestBidMon) + 1e-9) {
    return {
      ...snap,
      highestBidMon: topBid.amountMon,
      highestBidderTag: topBid.bidderTag,
      highestBidderDisplay: topBid.displayTag,
      bidCount: Math.max(snap.bidCount, snap.bids.length),
    };
  }
  return snap;
}

export function isForcedMockUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('mock') === '1';
}

export function getExpectedHostKey(): string {
  return (import.meta.env.VITE_HOST_KEY ?? '').trim() || 'initium2026';
}

export function isCustomHostKeyConfigured(): boolean {
  return Boolean((import.meta.env.VITE_HOST_KEY ?? '').trim());
}

export async function fetchMonBalance(address: string): Promise<string | null> {
  if (!address || !/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return null;
  }
  const rpcs = [
    deployments.rpcPrimary,
    deployments.rpcFallback,
    'https://monad-testnet.drpc.org',
  ].filter(Boolean);
  for (const rpcUrl of rpcs) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'eth_getBalance',
          params: [address, 'latest'],
        }),
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { result?: string };
      if (typeof data.result === 'string' && data.result.startsWith('0x')) {
        const wei = BigInt(data.result);
        const whole = wei / 1000000000000000000n;
        const frac = ((wei % 1000000000000000000n) / 1000000000000000n)
          .toString()
          .padStart(3, '0');
        return `${whole.toString()}.${frac}`;
      }
    } catch {
      // Try fallback RPC
    } finally {
      window.clearTimeout(timer);
    }
  }
  return null;
}

export function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
  if (!raw || raw === 'same-origin') {
    return '';
  }
  return raw.replace(/\/+$/, '');
}

function buildUrl(path: string): string {
  const base = getApiBaseUrl();
  return `${base}${path}`;
}

function isRateLimitMessage(msg: string): boolean {
  return /\b429\b|rate\s*limit/i.test(msg);
}

function sanitizeErrorMessage(raw: string): string {
  if (isRateLimitMessage(raw)) {
    return 'Monad Testnet ağı şu an yoğun (hız sınırı). Birkaç saniye bekleyip tekrar deneyin.';
  }
  if (/missing or invalid parameters|insufficient funds/i.test(raw)) {
    return 'İşlem şu an tamamlanamadı (ağ veya test bakiyesi güncelleniyor). Birkaç saniye sonra tekrar deneyin.';
  }
  if (/transaction reverted on-chain/i.test(raw)) {
    return 'İşlem zincirde onaylanmadı (fiyat değişmiş olabilir). Güncel tutarla tekrar deneyin.';
  }
  if (/bidtoolow/i.test(raw)) {
    return 'Teklif tutarı güncel minimumun altında. Güncel tutarla tekrar deneyin.';
  }
  const cutRaw = raw.split(/Raw Call Arguments:|Contract Call:|Version:\s*viem/i)[0]?.trim() || raw;
  if (cutRaw.length > 180) {
    return `${cutRaw.slice(0, 177)}...`;
  }
  return cutRaw;
}

async function fetchJsonOnce<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 2500,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(buildUrl(path), {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });
    const text = await res.text();
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Beklenmeyen yanıt (${res.status})`);
    }
    const data = JSON.parse(text) as T & { error?: string; message?: string };
    if (!res.ok) {
      throw new Error(data.error || data.message || `API hatası (${res.status})`);
    }
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchJson<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 2500,
  retryOnRateLimit = false,
): Promise<T> {
  try {
    return await fetchJsonOnce<T>(path, init, timeoutMs);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (retryOnRateLimit && isRateLimitMessage(rawMsg)) {
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      try {
        return await fetchJsonOnce<T>(path, init, timeoutMs);
      } catch (retryErr) {
        const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
        throw new Error(sanitizeErrorMessage(retryMsg));
      }
    }
    throw new Error(sanitizeErrorMessage(rawMsg));
  }
}

export async function checkHealth(): Promise<HealthResponse | null> {
  if (isForcedMockUrl()) {
    return null;
  }
  const apiBase = getApiBaseUrl();
  const timeoutMs = apiBase ? 6000 : 1500;
  if (!apiBase && typeof window === 'undefined') {
    return null;
  }
  try {
    const health = await fetchJson<HealthResponse>('/api/health', { method: 'GET' }, timeoutMs);
    if (health && health.ok && health.chainId === 10143) {
      return health;
    }
    return null;
  } catch {
    return null;
  }
}

export async function listAuctionIdsApi(): Promise<number[]> {
  try {
    const res = await fetchJson<{ ok: boolean; auctionIds: number[] }>(
      '/api/auctions',
      { method: 'GET' },
      8000,
      true,
    );
    if (res && Array.isArray(res.auctionIds)) {
      return res.auctionIds;
    }
    return [];
  } catch {
    return [];
  }
}

export async function createAuctionApi(
  input: CreateAuctionInput,
  liveMode: boolean,
  fallbackCurrentId: number,
  hostKey?: string,
): Promise<AuctionSnapshot> {
  if (!liveMode) {
    return createMockAuction(input, fallbackCurrentId);
  }
  const res = await fetchJson<AuctionSnapshot | { auction: AuctionSnapshot }>(
    '/api/auctions',
    {
      method: 'POST',
      headers: hostKey ? { 'X-Host-Key': hostKey } : undefined,
      body: JSON.stringify(input),
    },
    15000,
    true,
  );
  const auction = 'auction' in res ? res.auction : res;
  return reconcileSnapshot({ ...auction, mode: 'live' });
}

export async function getAuctionApi(
  auctionId: number,
  liveMode: boolean,
): Promise<AuctionSnapshot> {
  if (!liveMode) {
    return isForcedMockUrl() ? getRecordedReplaySnapshot() : getInitialMockSnapshot();
  }
  const auction = await fetchJson<AuctionSnapshot>(
    `/api/auctions/${auctionId}`,
    { method: 'GET' },
    12000,
    true,
  );
  return reconcileSnapshot({ ...auction, mode: 'live' });
}

export async function placeBidApi(
  auctionId: number,
  amountMon: string,
  signed: SignedEphemeralPayload,
  liveMode: boolean,
  currentSnapshot: AuctionSnapshot,
): Promise<{ ok: boolean; bid: BidRecord; auction: AuctionSnapshot }> {
  if (!liveMode) {
    return placeMockBid(currentSnapshot, amountMon, {
      bidderTag: signed.bidderTag,
      displayTag: signed.displayTag,
    });
  }
  const res = await fetchJson<{ ok: boolean; bid: BidRecord; auction: AuctionSnapshot }>(
    `/api/auctions/${auctionId}/bid`,
    {
      method: 'POST',
      body: JSON.stringify({
        amountMon,
        bidAmountMon: amountMon,
        bidderTag: signed.bidderTag,
        displayTag: signed.displayTag,
        ephemeralAddr: signed.ephemeralAddr,
        nonce: signed.nonce,
        signature: signed.signature,
      }),
    },
    15000,
    true,
  );
  return { ...res, auction: reconcileSnapshot({ ...res.auction, mode: 'live' }) };
}

export async function startDemoWarApi(
  auctionId: number,
  hostKey?: string,
): Promise<{ ok: boolean; auction: AuctionSnapshot }> {
  const res = await fetchJson<{ ok: boolean; auction: AuctionSnapshot }>(
    `/api/auctions/${auctionId}/demo-war`,
    {
      method: 'POST',
      headers: hostKey ? { 'X-Host-Key': hostKey } : undefined,
    },
    25000,
    true,
  );
  return { ...res, auction: reconcileSnapshot({ ...res.auction, mode: 'live' }) };
}

export async function claimWinApi(
  auctionId: number,
  recipient: string,
  signed: SignedEphemeralPayload,
  liveMode: boolean,
  currentSnapshot: AuctionSnapshot,
): Promise<{ ok: boolean; claim: AuctionSnapshot['claim']; auction: AuctionSnapshot }> {
  if (!liveMode) {
    return claimMockSingleWin(currentSnapshot, recipient);
  }
  const res = await fetchJson<{
    ok: boolean;
    claim: AuctionSnapshot['claim'];
    auction: AuctionSnapshot;
  }>(
    `/api/auctions/${auctionId}/claim`,
    {
      method: 'POST',
      body: JSON.stringify({
        recipient,
        ephemeralAddr: signed.ephemeralAddr,
        bidderTag: signed.bidderTag,
        nonce: signed.nonce,
        signature: signed.signature,
      }),
    },
    15000,
    true,
  );
  return { ...res, auction: reconcileSnapshot({ ...res.auction, mode: 'live' }) };
}

export async function createSyndicateApi(
  auctionId: number,
  creatorAmountMon: string,
  neededAmountMon: string,
  signed: SignedEphemeralPayload,
  liveMode: boolean,
  currentSnapshot: AuctionSnapshot,
): Promise<{ ok: boolean; syndicate: SyndicateRecord; auction: AuctionSnapshot }> {
  if (!liveMode) {
    return createMockSyndicateListing(currentSnapshot, creatorAmountMon, neededAmountMon, {
      bidderTag: signed.bidderTag,
      displayTag: signed.displayTag,
    });
  }
  const res = await fetchJson<{
    ok: boolean;
    syndicate: SyndicateRecord;
    auction: AuctionSnapshot;
  }>(
    `/api/auctions/${auctionId}/syndicates`,
    {
      method: 'POST',
      body: JSON.stringify({
        creatorAmountMon,
        neededAmountMon,
        creatorTag: signed.bidderTag,
        creatorDisplayTag: signed.displayTag,
        ephemeralAddr: signed.ephemeralAddr,
        nonce: signed.nonce,
        signature: signed.signature,
      }),
    },
    15000,
    true,
  );
  return { ...res, auction: reconcileSnapshot({ ...res.auction, mode: 'live' }) };
}

export async function joinSyndicateApi(
  auctionId: number,
  syndicateId: number,
  signed: SignedEphemeralPayload,
  liveMode: boolean,
  currentSnapshot: AuctionSnapshot,
): Promise<{ ok: boolean; syndicate: SyndicateRecord; auction: AuctionSnapshot }> {
  if (!liveMode) {
    return joinMockSyndicate(currentSnapshot, syndicateId, {
      bidderTag: signed.bidderTag,
      displayTag: signed.displayTag,
    });
  }
  const res = await fetchJson<{
    ok: boolean;
    syndicate: SyndicateRecord;
    auction: AuctionSnapshot;
  }>(
    `/api/auctions/${auctionId}/syndicates/${syndicateId}/join`,
    {
      method: 'POST',
      body: JSON.stringify({
        partnerTag: signed.bidderTag,
        partnerDisplayTag: signed.displayTag,
        ephemeralAddr: signed.ephemeralAddr,
        nonce: signed.nonce,
        signature: signed.signature,
      }),
    },
    15000,
    true,
  );
  return { ...res, auction: reconcileSnapshot({ ...res.auction, mode: 'live' }) };
}

export async function placeSyndicateBidApi(
  auctionId: number,
  syndicateId: number,
  bidAmountMon: string,
  topUpMon: string | undefined,
  signed: SignedEphemeralPayload,
  liveMode: boolean,
  currentSnapshot: AuctionSnapshot,
): Promise<{ ok: boolean; bid: BidRecord; syndicate: SyndicateRecord; auction: AuctionSnapshot }> {
  if (!liveMode) {
    return placeMockSyndicateBid(currentSnapshot, syndicateId, bidAmountMon, topUpMon, {
      bidderTag: signed.bidderTag,
    });
  }
  const res = await fetchJson<{
    ok: boolean;
    bid: BidRecord;
    syndicate: SyndicateRecord;
    auction: AuctionSnapshot;
  }>(
    `/api/auctions/${auctionId}/syndicates/${syndicateId}/bid`,
    {
      method: 'POST',
      body: JSON.stringify({
        amountMon: bidAmountMon,
        bidAmountMon,
        topUpMon: topUpMon && Number(topUpMon) > 0 ? topUpMon : undefined,
        signerTag: signed.bidderTag,
        ephemeralAddr: signed.ephemeralAddr,
        nonce: signed.nonce,
        signature: signed.signature,
      }),
    },
    15000,
    true,
  );
  return { ...res, auction: reconcileSnapshot({ ...res.auction, mode: 'live' }) };
}

export async function revealSyndicateApi(
  auctionId: number,
  syndicateId: number,
  revealAddr: string,
  contactNote: string,
  signed: SignedEphemeralPayload,
  liveMode: boolean,
  currentSnapshot: AuctionSnapshot,
  role?: 'creator' | 'partner',
): Promise<{ ok: boolean; syndicate: SyndicateRecord; auction: AuctionSnapshot }> {
  if (!liveMode) {
    return revealMockSyndicateWin(currentSnapshot, syndicateId, revealAddr, contactNote, {
      bidderTag: signed.bidderTag,
    });
  }
  const res = await fetchJson<{
    ok: boolean;
    syndicate: SyndicateRecord;
    auction: AuctionSnapshot;
  }>(
    `/api/auctions/${auctionId}/syndicates/${syndicateId}/reveal`,
    {
      method: 'POST',
      body: JSON.stringify({
        role,
        revealAddr,
        contactNote,
        signerTag: signed.bidderTag,
        ephemeralAddr: signed.ephemeralAddr,
        nonce: signed.nonce,
        signature: signed.signature,
      }),
    },
    15000,
    true,
  );
  return { ...res, auction: reconcileSnapshot({ ...res.auction, mode: 'live' }) };
}

export async function withdrawSyndicateApi(
  auctionId: number,
  syndicateId: number,
  recipient: string,
  signed: SignedEphemeralPayload,
  liveMode: boolean,
  currentSnapshot: AuctionSnapshot,
): Promise<{ ok: boolean; withdrawnMon: string; txHash: string; auction: AuctionSnapshot }> {
  if (!liveMode) {
    return withdrawMockSyndicateShare(currentSnapshot, syndicateId, recipient, {
      bidderTag: signed.bidderTag,
    });
  }
  const res = await fetchJson<{
    ok: boolean;
    withdrawnMon: string;
    txHash: string;
    auction: AuctionSnapshot;
  }>(
    `/api/auctions/${auctionId}/syndicates/${syndicateId}/withdraw`,
    {
      method: 'POST',
      body: JSON.stringify({
        recipient,
        signerTag: signed.bidderTag,
        ephemeralAddr: signed.ephemeralAddr,
        nonce: signed.nonce,
        signature: signed.signature,
      }),
    },
    15000,
    true,
  );
  return { ...res, auction: reconcileSnapshot({ ...res.auction, mode: 'live' }) };
}

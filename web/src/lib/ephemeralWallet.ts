import type { EphemeralIdentity, SignedEphemeralPayload } from '../types/initium';

export function getParticipantSlot(): string {
  if (typeof window === 'undefined') return '';
  return (new URLSearchParams(window.location.search).get('as') ?? '').trim();
}

function getStorageKey(): string {
  const slot = getParticipantSlot();
  return slot ? `initium_ephemeral_v1:${slot}` : 'initium_ephemeral_v1';
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function deriveHexHash(seed: string, length: number): string {
  // Deterministic non-cryptographic mixing helper strictly for browser session display/mock tags.
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  let out = '';
  let round = 0;
  while (out.length < length) {
    const input = `${seed}:${round}`;
    for (let i = 0; i < input.length; i += 1) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    out += (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
    round += 1;
  }
  return out.slice(0, length);
}

export function shortSealFromTag(tag: string): string {
  const clean = tag.replace(/^0x/i, '');
  const tail = clean.slice(-4).toUpperCase() || '0000';
  return tail;
}

export function createEphemeralIdentity(auctionId = 1): EphemeralIdentity {
  const ephemeralPrivKey = `0x${randomHex(32)}`;
  const addrHex = deriveHexHash(`addr:${ephemeralPrivKey}`, 40);
  const ephemeralAddr = `0x${addrHex}`;
  const tagHex = deriveHexHash(`tag:${auctionId}:${ephemeralAddr}`, 64);
  const bidderTag = `0x${tagHex}`;
  const sealCode = shortSealFromTag(bidderTag);
  return {
    ephemeralPrivKey,
    ephemeralAddr,
    bidderTag,
    displayTag: `GİZLİ MÜHÜR #${sealCode}`,
    nonce: 1,
    createdAtMs: Date.now(),
  };
}

export function loadOrCreateEphemeralIdentity(auctionId = 1): EphemeralIdentity {
  try {
    const raw = sessionStorage.getItem(getStorageKey());
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<EphemeralIdentity>;
      if (
        parsed.ephemeralPrivKey &&
        parsed.ephemeralAddr &&
        parsed.bidderTag &&
        parsed.displayTag &&
        typeof parsed.nonce === 'number'
      ) {
        return parsed as EphemeralIdentity;
      }
    }
  } catch {
    // Ignore storage read issues and fall back to fresh identity.
  }
  const fresh = createEphemeralIdentity(auctionId);
  saveEphemeralIdentity(fresh);
  return fresh;
}

export function saveEphemeralIdentity(identity: EphemeralIdentity): void {
  try {
    sessionStorage.setItem(getStorageKey(), JSON.stringify(identity));
  } catch {
    // Ignore quota/sandbox errors.
  }
}

export function rotateEphemeralIdentity(auctionId = 1): EphemeralIdentity {
  const next = createEphemeralIdentity(auctionId);
  saveEphemeralIdentity(next);
  return next;
}

export function signEphemeralAction(
  identity: EphemeralIdentity,
  action: string,
  payload: Record<string, unknown>,
): { signed: SignedEphemeralPayload; nextIdentity: EphemeralIdentity } {
  const nonce = identity.nonce;
  const message = JSON.stringify({
    domain: 'InitiumShadowAuction',
    chainId: 10143,
    action,
    nonce,
    bidderTag: identity.bidderTag,
    payload,
  });

  // Digest-style signature placeholder for v1 mock/UI preview; live EIP-712 relay signing happens via backend/wallet.
  const sigBody = deriveHexHash(`sig:${identity.ephemeralPrivKey}:${message}`, 128);
  const signature = `0x${sigBody}1b`;

  const nextIdentity: EphemeralIdentity = {
    ...identity,
    nonce: nonce + 1,
  };
  saveEphemeralIdentity(nextIdentity);

  return {
    signed: {
      ephemeralAddr: identity.ephemeralAddr,
      bidderTag: identity.bidderTag,
      displayTag: identity.displayTag,
      nonce,
      signature,
      action,
      message,
    },
    nextIdentity,
  };
}

export function shortAddress(address: string, head = 6, tail = 4): string {
  if (!address || address.length <= head + tail + 2) return address;
  return `${address.slice(0, head)}...${address.slice(-tail)}`;
}

import type { AuctionSnapshot } from '../types/initium';
import { getParticipantSlot } from './ephemeralWallet';
import { parseMon } from './mockEngine';

export const MAX_PARTICIPANT_BUDGET_MON = 0.5;

function getMyTagsStorageKey(): string {
  const slot = getParticipantSlot();
  return slot ? `initium_my_tags_v1:${slot}` : 'initium_my_tags_v1';
}

type TagsByAuction = Record<string, string[]>;

function readAllTags(): TagsByAuction {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(getMyTagsStorageKey());
    if (!raw) return {};
    return JSON.parse(raw) as TagsByAuction;
  } catch {
    return {};
  }
}

export function loadMyTagsForAuction(auctionId: number): string[] {
  const all = readAllTags();
  return Array.isArray(all[String(auctionId)]) ? all[String(auctionId)]! : [];
}

export function addMyTagForAuction(auctionId: number, tag: string | null | undefined): string[] {
  if (!tag) return loadMyTagsForAuction(auctionId);
  const normalized = tag.trim().toLowerCase();
  const all = readAllTags();
  const key = String(auctionId);
  const existing = Array.isArray(all[key]) ? all[key]! : [];
  if (existing.includes(normalized)) {
    return existing;
  }
  const next = [...existing, normalized];
  all[key] = next;
  try {
    window.sessionStorage.setItem(getMyTagsStorageKey(), JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export interface ParticipantBudgetState {
  maxBudgetMon: number;
  lockedSingleMon: number;
  lockedSyndicateMon: number;
  remainingMon: number;
  availableForSingleBidMon: number;
}

export function computeParticipantBudget(
  snapshot: AuctionSnapshot,
  identityTag: string,
  myOnChainTags: string[],
): ParticipantBudgetState {
  const mine = new Set([
    identityTag.trim().toLowerCase(),
    ...myOnChainTags.map((t) => t.trim().toLowerCase()),
  ]);

  // Leading single bid owned by this participant (automatically refunded when outbid)
  let lockedSingleMon = 0;
  if (snapshot.status === 'LIVE' && snapshot.highestBidderTag) {
    const leaderBid = snapshot.bids.find(
      (b) =>
        !b.isSyndicate &&
        b.status === 'LEADING' &&
        mine.has(b.bidderTag.trim().toLowerCase()),
    );
    if (leaderBid) {
      lockedSingleMon = parseMon(leaderBid.amountMon);
    }
  }

  // Active / open syndicate shares owned by this participant
  let lockedSyndicateMon = 0;
  for (const syn of snapshot.syndicates) {
    if (syn.status === 'CANCELLED' || syn.status === 'WITHDRAWN') {
      continue;
    }
    const isCreator = mine.has(syn.creatorTag.trim().toLowerCase());
    const isPartner = Boolean(syn.partnerTag && mine.has(syn.partnerTag.trim().toLowerCase()));
    if (isCreator && !syn.creatorWithdrawn) {
      lockedSyndicateMon += parseMon(syn.creatorAmountMon);
    }
    if (isPartner && !syn.partnerWithdrawn) {
      lockedSyndicateMon += parseMon(syn.partnerAmountMon);
    }
  }

  const remainingMon = Math.max(
    0,
    Number((MAX_PARTICIPANT_BUDGET_MON - lockedSingleMon - lockedSyndicateMon).toFixed(4)),
  );
  // Replacing your own leading single bid atomically frees the previous single bid
  const availableForSingleBidMon = Math.max(
    0,
    Number((MAX_PARTICIPANT_BUDGET_MON - lockedSyndicateMon).toFixed(4)),
  );

  return {
    maxBudgetMon: MAX_PARTICIPANT_BUDGET_MON,
    lockedSingleMon,
    lockedSyndicateMon,
    remainingMon,
    availableForSingleBidMon,
  };
}

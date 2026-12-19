import { config } from "../src/config.js";

const BASE = process.env.SMOKE_BASE_URL || `http://localhost:${config.port}`;

async function jsonReq<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = (await resp.json()) as T & { ok?: boolean; error?: string };
  if (!resp.ok) {
    throw new Error(`${init?.method ?? "GET"} ${path} -> ${resp.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log("=== Initium Live Testnet Smoke Test ===");
  const health = await jsonReq<{
    ok: boolean;
    chainId: number;
    shadowAuction: string;
    relayerAddress: string;
    rpcMode: string;
  }>("/api/health");
  console.log("1. /api/health:", health);
  if (!health.ok || health.chainId !== 10143) throw new Error("Health check failed");

  const created = await jsonReq<{ auctionId: number; remainingSec: number; allowSyndicate: boolean }>(
    "/api/auctions",
    {
      method: "POST",
      body: JSON.stringify({
        title: "Initium Smoke Test Eser #01",
        startPriceMon: "0.02",
        minIncrementMon: "0.01",
        durationSec: 25,
        antiSnipeWindowSec: 3,
        allowSyndicate: true,
      }),
    },
  );
  console.log(`2. Created auction #${created.auctionId} (remainingSec=${created.remainingSec}, allowSyndicate=${created.allowSyndicate})`);

  const war = await jsonReq<{
    ok: boolean;
    auction: {
      auctionId: number;
      highestBidMon: string;
      highestBidderDisplay: string;
      remainingSec: number;
      bids: Array<{ bidIndex: number; displayTag: string; amountMon: string; txHash: string; txFrom: string; isSyndicate: boolean; elapsedMs: number }>;
      syndicates: Array<{ syndicateId: number; status: string; displayTag: string; totalPoolMon: string; txHash: string; joinTxHash?: string }>;
      telemetry: { avgConfirmMs: number; totalGasUsed: string; estimatedCostUsd: string };
    };
  }>(`/api/auctions/${created.auctionId}/demo-war`, { method: "POST" });

  console.log(`3. demo-war complete: highest=${war.auction.highestBidMon} MON by ${war.auction.highestBidderDisplay}`);
  console.log("   telemetry:", war.auction.telemetry);
  for (const b of war.auction.bids) {
    const match = b.txFrom.toLowerCase() === health.relayerAddress.toLowerCase();
    console.log(`   bid #${b.bidIndex}: ${b.displayTag} ${b.amountMon} MON | ${b.elapsedMs}ms | syn=${b.isSyndicate} | txFrom==relayer=${match} | ${b.txHash}`);
    if (!match) throw new Error(`Bid #${b.bidIndex} txFrom did NOT match relayer!`);
  }
  const activeSyn = war.auction.syndicates.find((s) => s.status === "ACTIVE_LEADING");
  const openSyn = war.auction.syndicates.find((s) => s.status === "OPEN_LISTING");
  if (!activeSyn || !openSyn) {
    throw new Error(`Expected both ACTIVE_LEADING and OPEN_LISTING syndicates, got: ${JSON.stringify(war.auction.syndicates)}`);
  }
  console.log(`   activeSyn=#${activeSyn.syndicateId} (${activeSyn.displayTag}, pool=${activeSyn.totalPoolMon} MON)`);
  console.log(`   openSyn=#${openSyn.syndicateId} (${openSyn.displayTag}, pool=${openSyn.totalPoolMon} MON)`);

  // Withdraw open listing anonymously right away
  const withdrawRes = await jsonReq<{ ok: boolean; withdrawnMon: string; txHash: string }>(
    `/api/auctions/${created.auctionId}/syndicates/${openSyn.syndicateId}/withdraw`,
    {
      method: "POST",
      body: JSON.stringify({
        role: "creator",
        recipient: "0x000000000000000000000000000000000000dEaD",
      }),
    },
  );
  console.log(`4. openSyn withdraw: ${withdrawRes.withdrawnMon} MON | tx=${withdrawRes.txHash}`);

  // Wait for auction end
  let remaining = war.auction.remainingSec;
  while (remaining > 0) {
    console.log(`   waiting for auction end (${remaining}s left)...`);
    await sleep(Math.min(remaining + 2, 5) * 1000);
    const snap = await jsonReq<{ remainingSec: number }>(`/api/auctions/${created.auctionId}`);
    remaining = snap.remainingSec;
  }
  await sleep(1500);

  // Mutual reveal for winning syndicate
  const rev1 = await jsonReq<{ ok: boolean; txHash: string; syndicate: { revealed: boolean; creatorReveal: unknown } }>(
    `/api/auctions/${created.auctionId}/syndicates/${activeSyn.syndicateId}/reveal`,
    {
      method: "POST",
      body: JSON.stringify({
        role: "creator",
        revealAddr: "0x1111111111111111111111111111111111111111",
        contactNote: "demo:ortak-1@initium",
      }),
    },
  );
  const rev2 = await jsonReq<{
    ok: boolean;
    txHash: string;
    syndicate: { revealed: boolean; status: string };
    auction: { claim: { claimed: boolean; claimTxHash: string | null } };
  }>(`/api/auctions/${created.auctionId}/syndicates/${activeSyn.syndicateId}/reveal`, {
    method: "POST",
    body: JSON.stringify({
      role: "partner",
      revealAddr: "0x2222222222222222222222222222222222222222",
      contactNote: "demo:ortak-2@initium",
    }),
  });
  console.log(`5. Mutual reveal complete: status=${rev2.syndicate.status} revealed=${rev2.syndicate.revealed} claimed=${rev2.auction.claim.claimed}`);
  console.log(`   creatorRevealTx=${rev1.txHash}`);
  console.log(`   partnerRevealTx=${rev2.txHash}`);
  console.log("=== SMOKE TEST PASSED ===");
}

main().catch((err) => {
  console.error("SMOKE TEST FAILED:", err);
  process.exit(1);
});

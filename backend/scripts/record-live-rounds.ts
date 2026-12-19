import fs from "node:fs";
import path from "node:path";
import { config, repoRoot } from "../src/config.js";
import type { AuctionSnapshot } from "../src/types.js";

const BASE = process.env.RECORD_BASE_URL || `http://localhost:${config.port}`;

async function jsonReq<T>(urlPath: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE}${urlPath}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = (await resp.json()) as T & { ok?: boolean; error?: string };
  if (!resp.ok) {
    throw new Error(`${init?.method ?? "GET"} ${urlPath} -> ${resp.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function isRealHash(hash: string | null | undefined): boolean {
  return typeof hash === "string" && /^0x[0-9a-fA-F]{64}$/.test(hash) && !/^0x0+$/.test(hash);
}

async function main() {
  console.log("=== Recording 3 Live Monad Testnet Rounds ===");
  const health = await jsonReq<{ ok: boolean; chainId: number; shadowAuction: string; relayerAddress: string }>(
    "/api/health",
  );
  if (!health.ok || health.chainId !== 10143) throw new Error("Health check failed");
  console.log("Health OK:", health);

  const rounds: AuctionSnapshot[] = [];

  for (let i = 1; i <= 3; i++) {
    console.log(`\n--- Round ${i}/3 ---`);
    const created = await jsonReq<AuctionSnapshot>("/api/auctions", {
      method: "POST",
      body: JSON.stringify({
        title: "Nadir Genesis Sanat Eseri #01",
        itemDescription:
          "Fiyat %100 şeffaf ve 0.6s senkron finality ile canlı güncellenir; teklifçilerin ve ortakların kimliği yalnızca kazanma halinde açılır.",
        startPriceMon: "0.05",
        minIncrementMon: "0.02",
        durationSec: 60,
        antiSnipeWindowSec: 10,
        allowSyndicate: true,
      }),
    });

    const war = await jsonReq<{ ok: boolean; auction: AuctionSnapshot }>(
      `/api/auctions/${created.auctionId}/demo-war`,
      { method: "POST" },
    );
    const snap = war.auction;

    // Validate real hashes & relayer txFrom
    if (snap.bids.length < 4) throw new Error(`Round ${i}: expected >=4 bids, got ${snap.bids.length}`);
    for (const b of snap.bids) {
      if (!isRealHash(b.txHash)) throw new Error(`Round ${i}: invalid txHash ${b.txHash}`);
      if (b.txFrom.toLowerCase() !== health.relayerAddress.toLowerCase()) {
        throw new Error(`Round ${i}: bid ${b.bidIndex} txFrom ${b.txFrom} !== relayer ${health.relayerAddress}`);
      }
    }
    const activeSyn = snap.syndicates.find((s) => s.status === "ACTIVE_LEADING");
    const openSyn = snap.syndicates.find((s) => s.status === "OPEN_LISTING");
    if (!activeSyn || !openSyn) throw new Error(`Round ${i}: missing ACTIVE_LEADING or OPEN_LISTING syndicate`);
    if (!isRealHash(activeSyn.txHash) || !isRealHash(openSyn.txHash)) {
      throw new Error(`Round ${i}: missing real syndicate txHash`);
    }

    const avgBidMs = Math.round(snap.bids.reduce((a, b) => a + b.elapsedMs, 0) / snap.bids.length);
    console.log(
      `Round ${i} OK: auction=#${snap.auctionId} bids=${snap.bids.length} highest=${snap.highestBidMon} MON avgBidMs=${avgBidMs}ms avgConfirmMs=${snap.telemetry.avgConfirmMs}ms totalGas=${snap.telemetry.totalGasUsed} estUsd=$${snap.telemetry.estimatedCostUsd}`,
    );
    for (const b of snap.bids) {
      console.log(`  bid #${b.bidIndex}: ${b.displayTag} ${b.amountMon} MON | ${b.elapsedMs}ms | ${b.txHash}`);
    }
    console.log(`  activeSyn #${activeSyn.syndicateId}: create=${activeSyn.txHash} join=${activeSyn.joinTxHash ?? "n/a"}`);
    console.log(`  openSyn   #${openSyn.syndicateId}: create=${openSyn.txHash}`);

    rounds.push(snap);
    if (i < 3) await sleep(2000);
  }

  // Pick cleanest, lowest-latency round
  const best = rounds.reduce((prev, curr) => {
    const prevAvgBid = prev.bids.reduce((a, b) => a + b.elapsedMs, 0) / prev.bids.length;
    const currAvgBid = curr.bids.reduce((a, b) => a + b.elapsedMs, 0) / curr.bids.length;
    return currAvgBid < prevAvgBid ? curr : prev;
  });

  const bestAvgBidMs = Math.round(best.bids.reduce((a, b) => a + b.elapsedMs, 0) / best.bids.length);
  const recorded: AuctionSnapshot = {
    ...best,
    mode: "recorded-live",
  };

  const outPath = path.join(repoRoot, "shared/mock-auction.json");
  fs.writeFileSync(outPath, JSON.stringify(recorded, null, 2) + "\n", "utf8");
  console.log(`\n=== BEST ROUND SAVED TO shared/mock-auction.json ===`);
  console.log(`auctionId: #${best.auctionId}`);
  console.log(`avgBidMs: ${bestAvgBidMs}ms | avgConfirmMs: ${best.telemetry.avgConfirmMs}ms | totalGasUsed: ${best.telemetry.totalGasUsed} | estimatedCostUsd: $${best.telemetry.estimatedCostUsd}`);
  console.log(`Single bid TX: ${best.bids[0]?.txHash}`);
  const synBid = best.bids.find((b) => b.isSyndicate);
  console.log(`Joint syn bid TX: ${synBid?.txHash}`);
  const actSyn = best.syndicates.find((s) => s.status === "ACTIVE_LEADING");
  console.log(`Syndicate create TX: ${actSyn?.txHash}`);
  console.log(`Syndicate join TX: ${actSyn?.joinTxHash ?? "n/a"}`);
}

main().catch((err) => {
  console.error("RECORD FAILED:", err);
  process.exit(1);
});

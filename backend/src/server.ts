import cors from "cors";
import express, { type Request, type Response } from "express";
import { config } from "./config.js";
import { getActiveRpcUrl } from "./rpc.js";
import {
  claimSingleWin,
  createAuction,
  createSyndicateListing,
  getAuctionSnapshot,
  joinSyndicate,
  listAuctionIds,
  placeSingleBid,
  placeSyndicateBid,
  revealSyndicateWin,
  runDemoWar,
  withdrawSyndicateShare,
} from "./service.js";
import { handleX402AnonPass } from "./x402.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

const corsOrigins =
  config.corsOrigin === "*"
    ? true
    : config.corsOrigin
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

app.use(
  cors({
    origin: corsOrigins,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-Payment", "Payment-Signature", "X-Host-Key"],
  }),
);

function sendError(res: Response, err: unknown, status = 400): void {
  const message = err instanceof Error ? err.message : String(err);
  res.status(status).json({ ok: false, error: message });
}

function parseIdParam(raw: string | string[] | undefined, name: string): number {
  const s = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(s);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`Invalid ${name}: ${String(s)}`);
  }
  return n;
}

// Root info endpoint for cloud health probes
app.get("/", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: "initium-backend",
    chainId: config.chainId,
    health: "/api/health",
  });
});

// 1. Health & network info
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    chainId: config.chainId,
    shadowAuction: config.shadowAuctionAddress,
    relayerAddress: config.relayerAddress,
    rpcMode: "eth_sendRawTransactionSync+failover",
    activeRpc: getActiveRpcUrl(),
    botCount: config.botAddresses.length,
  });
});

// Helper list of auctions
app.get("/api/auctions", async (_req: Request, res: Response) => {
  try {
    const ids = await listAuctionIds();
    res.json({ ok: true, auctionIds: ids });
  } catch (err) {
    sendError(res, err, 500);
  }
});

// 2. Create live auction
app.post("/api/auctions", async (req: Request, res: Response) => {
  try {
    const snapshot = await createAuction(req.body ?? {});
    res.status(201).json(snapshot);
  } catch (err) {
    sendError(res, err, 400);
  }
});

// 3. Get live auction snapshot (exact shared/mock-auction.json schema)
app.get("/api/auctions/:auctionId", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const snapshot = await getAuctionSnapshot(auctionId);
    res.json(snapshot);
  } catch (err) {
    sendError(res, err, 404);
  }
});

// 4. Single anonymous bid (tx.from == Relayer)
app.post("/api/auctions/:auctionId/bid", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const result = await placeSingleBid(auctionId, req.body ?? {});
    res.json({ ok: true, ...result });
  } catch (err) {
    sendError(res, err, 400);
  }
});

// 5. 4-bot live bidding war (includes syndicate listing + join + joint bid)
app.post("/api/auctions/:auctionId/demo-war", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const auction = await runDemoWar(auctionId);
    res.json({ ok: true, auction });
  } catch (err) {
    sendError(res, err, 500);
  }
});

// 6. Single winner claimWin to clean recipient
app.post("/api/auctions/:auctionId/claim", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const result = await claimSingleWin(auctionId, req.body ?? {});
    res.json({ ok: true, ...result });
  } catch (err) {
    sendError(res, err, 400);
  }
});

// 7. Create anonymous syndicate listing
app.post("/api/auctions/:auctionId/syndicates", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const result = await createSyndicateListing(auctionId, req.body ?? {});
    res.status(201).json({ ok: true, ...result });
  } catch (err) {
    sendError(res, err, 400);
  }
});

// 8. Join open syndicate listing (0.6s)
app.post("/api/auctions/:auctionId/syndicates/:syndicateId/join", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const syndicateId = parseIdParam(req.params.syndicateId, "syndicateId");
    const result = await joinSyndicate(auctionId, syndicateId, req.body ?? {});
    res.json({ ok: true, ...result });
  } catch (err) {
    sendError(res, err, 400);
  }
});

// 9. Place joint syndicate bid (optional topUpMon)
app.post("/api/auctions/:auctionId/syndicates/:syndicateId/bid", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const syndicateId = parseIdParam(req.params.syndicateId, "syndicateId");
    const result = await placeSyndicateBid(auctionId, syndicateId, req.body ?? {});
    res.json({ ok: true, ...result });
  } catch (err) {
    sendError(res, err, 400);
  }
});

// 10. Mutual reveal & claim winning syndicate
app.post("/api/auctions/:auctionId/syndicates/:syndicateId/reveal", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const syndicateId = parseIdParam(req.params.syndicateId, "syndicateId");
    const result = await revealSyndicateWin(auctionId, syndicateId, req.body ?? {});
    res.json({ ok: true, ...result });
  } catch (err) {
    sendError(res, err, 400);
  }
});

// 11. Anonymous withdraw for losing or unjoined syndicate
app.post("/api/auctions/:auctionId/syndicates/:syndicateId/withdraw", async (req: Request, res: Response) => {
  try {
    const auctionId = parseIdParam(req.params.auctionId, "auctionId");
    const syndicateId = parseIdParam(req.params.syndicateId, "syndicateId");
    const result = await withdrawSyndicateShare(auctionId, syndicateId, req.body ?? {});
    res.json({ ok: true, ...result });
  } catch (err) {
    sendError(res, err, 400);
  }
});

// Optional x402 anonymous pass
app.post("/api/x402/anon-pass", (req: Request, res: Response) => {
  void handleX402AnonPass(req, res);
});

app.listen(config.port, "0.0.0.0", () => {
  console.log(`Initium backend listening on http://0.0.0.0:${config.port}`);
  console.log(`  chainId:        ${config.chainId}`);
  console.log(`  shadowAuction:  ${config.shadowAuctionAddress}`);
  console.log(`  relayerAddress: ${config.relayerAddress}`);
  console.log(`  corsOrigin:     ${config.corsOrigin}`);
  console.log(`  bots loaded:    ${config.botAddresses.length}`);
});

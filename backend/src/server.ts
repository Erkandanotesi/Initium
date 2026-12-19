import cors from "cors";
import express, { type Request, type Response } from "express";
import { config } from "./config.js";
import { deployerAccount, getRound, startDemoRound, waitForRoundSettled } from "./orchestrator.js";
import { getActiveRpcUrl, withRpcFailover } from "./rpc.js";
import {
  buildX402Challenge,
  encodePaymentRequiredHeader,
  executeAgentDemoNativePayment,
  settleViaFacilitator,
  verifyNativeFallbackTx,
  type VerifiedPayment,
} from "./x402.js";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "64kb" }));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (config.corsOrigins.includes("*") || config.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      // Allow localhost dev origins by default during hackathon iteration
      if (/^https?:\/\/localhost(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    exposedHeaders: ["PAYMENT-REQUIRED", "X-PAYMENT-MODE"],
  }),
);

// Separate rate limits: generous for read polling, stricter for on-chain writes.
const rateMap = new Map<string, { count: number; resetAt: number }>();
function rateLimit(bucket: string, maxPerMin: number) {
  return (req: Request, res: Response, next: express.NextFunction) => {
    const key = `${bucket}:${req.ip || "unknown"}`;
    const now = Date.now();
    if (rateMap.size > 1000) {
      for (const [k, v] of rateMap) {
        if (now > v.resetAt) rateMap.delete(k);
      }
    }
    const entry = rateMap.get(key);
    if (!entry || now > entry.resetAt) {
      rateMap.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxPerMin) {
      return res.status(429).json({ error: "Too many requests" });
    }
    return next();
  };
}
const readLimiter = rateLimit("read", 240);
const writeLimiter = rateLimit("write", 20);

// 1. GET /api/health
app.get("/api/health", readLimiter, async (_req: Request, res: Response) => {
  try {
    const latestBlock = await withRpcFailover((client) => client.getBlockNumber());
    res.json({
      status: "ok",
      chainId: config.chainId,
      activeRpc: getActiveRpcUrl(),
      x402Facilitator: config.x402Facilitator,
      contractAddress: config.contractAddress,
      latestBlock: Number(latestBlock),
      mode: "live",
    });
  } catch (err) {
    res.status(503).json({
      status: "degraded",
      chainId: config.chainId,
      activeRpc: getActiveRpcUrl(),
      x402Facilitator: config.x402Facilitator,
      contractAddress: config.contractAddress,
      latestBlock: null,
      mode: "live",
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

// 2. POST /api/demo/start
app.post("/api/demo/start", writeLimiter, async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as {
      question?: string;
      optionA?: string;
      optionB?: string;
      honestChoice?: 0 | 1;
      trollCount?: number;
    };
    const started = await startDemoRound(body);
    res.json(started);
  } catch (err) {
    console.error("[/api/demo/start] error:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// 3. GET /api/rounds/:roundId
app.get("/api/rounds/:roundId", readLimiter, (req: Request, res: Response) => {
  const id = Number(req.params.roundId);
  if (!Number.isInteger(id) || id < 0) {
    return res.status(400).json({ error: "Invalid roundId" });
  }
  const round = getRound(id);
  if (!round) {
    return res.status(404).json({ error: `Round ${id} not found` });
  }
  return res.json(round);
});

// 4. POST /api/x402/dispute
app.post("/api/x402/dispute", writeLimiter, async (req: Request, res: Response) => {
  const body = (req.body || {}) as {
    question?: string;
    optionA?: string;
    optionB?: string;
    honestChoice?: 0 | 1;
    trollCount?: number;
    agentDemo?: boolean;
  };
  const resourceUrl = `${req.protocol}://${req.get("host")}${req.originalUrl}`;
  const challenge = buildX402Challenge(resourceUrl);

  const paymentHeader =
    req.header("PAYMENT-SIGNATURE") || req.header("X-PAYMENT") || undefined;
  const nativeTxHeader = req.header("X-MONAD-PAYMENT-TX") || undefined;
  const isAgentDemo = req.header("X-X402-AGENT-DEMO") === "true" || body.agentDemo === true;

  if (!paymentHeader && !nativeTxHeader && !isAgentDemo) {
    res.setHeader("PAYMENT-REQUIRED", encodePaymentRequiredHeader(challenge));
    return res.status(402).json(challenge);
  }

  let verified: VerifiedPayment;
  try {
    if (paymentHeader) {
      verified = await settleViaFacilitator(paymentHeader, resourceUrl, challenge);
    } else if (nativeTxHeader) {
      verified = await verifyNativeFallbackTx(nativeTxHeader);
    } else {
      verified = await executeAgentDemoNativePayment();
    }
  } catch (err) {
    return res.status(402).json({
      ...challenge,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  try {
    const started = await startDemoRound({
      question: body.question,
      optionA: body.optionA,
      optionB: body.optionB,
      honestChoice: body.honestChoice ?? 0,
      trollCount: body.trollCount ?? 3,
    });
    const settled = await waitForRoundSettled(started.roundId);
    if (settled.phase !== "SETTLED" || settled.winningChoice === null) {
      return res.status(500).json({
        error: settled.error || "Round did not settle",
        roundId: settled.roundId,
        paymentMode: verified.paymentMode,
        paymentTxHash: verified.paymentTxHash,
      });
    }

    const totalVotes = settled.votesA + settled.votesB;
    const confidence =
      settled.winningChoice === 2
        ? 0.5
        : totalVotes > 0
          ? Number(
              ((settled.winningChoice === 0 ? settled.votesA : settled.votesB) / totalVotes).toFixed(2),
            )
          : 0;

    res.setHeader("X-PAYMENT-MODE", verified.paymentMode);
    return res.json({
      paymentMode: verified.paymentMode,
      paymentTxHash: verified.paymentTxHash,
      roundId: settled.roundId,
      verdict: settled.winningChoice,
      confidence,
      settleTxHash: settled.settleTxHash,
      elapsedMs: settled.elapsedMs,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : String(err),
      paymentMode: verified.paymentMode,
      paymentTxHash: verified.paymentTxHash,
    });
  }
});

// 5. POST /api/admin-oracle/tamper
app.post("/api/admin-oracle/tamper", (req: Request, res: Response) => {
  const body = (req.body || {}) as { targetOutcome?: 0 | 1 };
  const targetOutcome: 0 | 1 = body.targetOutcome === 0 ? 0 : 1;
  res.json({
    operator: deployerAccount.address,
    originalOutcome: targetOutcome === 0 ? 1 : 0,
    tamperedOutcome: targetOutcome,
    note: "Tek imza ile sonuç anında değiştirildi — sıfır slashing, sıfır kanıt.",
  });
});

app.listen(config.port, () => {
  console.log(`Mizan backend listening on http://localhost:${config.port}`);
  console.log(`  chainId:         ${config.chainId}`);
  console.log(`  contractAddress: ${config.contractAddress}`);
  console.log(`  deployer:        ${deployerAccount.address}`);
  console.log(`  activeRpc:       ${getActiveRpcUrl()}`);
  console.log(`  x402Facilitator: ${config.x402Facilitator}`);
  console.log(`  corsOrigins:     ${config.corsOrigins.join(", ")}`);
});

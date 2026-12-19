const BASE = process.env.API_BASE_URL || "http://localhost:4000";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log(`Running live Mizan smoke test against ${BASE} ...`);

  // 1. Health
  const healthRes = await fetch(`${BASE}/api/health`);
  assert(healthRes.status === 200, `/api/health returned ${healthRes.status}`);
  const health = (await healthRes.json()) as Record<string, unknown>;
  assert(health.status === "ok", `health.status !== ok (${health.status})`);
  assert(health.chainId === 10143, `health.chainId !== 10143 (${health.chainId})`);
  console.log("1. GET /api/health OK:", JSON.stringify(health));

  // 2. Demo live 6s round
  const startRes = await fetch(`${BASE}/api/demo/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: "Bu teslimatta kurye paketi hasarsız ve zamanında teslim etti mi?",
      optionA: "EVET (Teslim edildi)",
      optionB: "HAYIR (İtiraz haklı)",
      honestChoice: 0,
      trollCount: 3,
    }),
  });
  assert(startRes.status === 200, `/api/demo/start returned ${startRes.status}`);
  const started = (await startRes.json()) as {
    roundId: number;
    openTxHash: string;
    commitEndBlock: number;
    revealEndBlock: number;
    mode: string;
  };
  assert(Number.isInteger(started.roundId) && started.roundId >= 0, "invalid roundId");
  console.log("2a. POST /api/demo/start OK:", JSON.stringify(started));

  let settled: Record<string, unknown> | null = null;
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    const pollRes = await fetch(`${BASE}/api/rounds/${started.roundId}`);
    assert(pollRes.status === 200, `/api/rounds/${started.roundId} returned ${pollRes.status}`);
    const data = (await pollRes.json()) as Record<string, unknown>;
    if (data.phase === "SETTLED") {
      settled = data;
      break;
    }
    if (data.error) {
      throw new Error(`Round failed: ${String(data.error)}`);
    }
  }
  assert(settled !== null, "Round did not reach SETTLED within 30s");
  const jurors = settled.jurors as Array<Record<string, unknown>>;
  const won = jurors.filter((j) => j.status === "WON").length;
  const slashed = jurors.filter((j) => j.status === "SLASHED").length;
  assert(won === 7 && slashed === 3, `Expected 7 WON / 3 SLASHED, got ${won} WON / ${slashed} SLASHED`);
  assert(typeof settled.settleTxHash === "string" && settled.settleTxHash.startsWith("0x"), "missing settleTxHash");
  console.log("2b. GET /api/rounds/:roundId SETTLED OK:", {
    roundId: settled.roundId,
    votesA: settled.votesA,
    votesB: settled.votesB,
    winningChoice: settled.winningChoice,
    totalStakedMon: settled.totalStakedMon,
    totalSlashedMon: settled.totalSlashedMon,
    rewardPerWinnerMon: settled.rewardPerWinnerMon,
    elapsedMs: settled.elapsedMs,
    totalGasUsed: settled.totalGasUsed,
    estimatedCostUsd: settled.estimatedCostUsd,
    settleTxHash: settled.settleTxHash,
    syncTxCount: settled.syncTxCount,
    fallbackTxCount: settled.fallbackTxCount,
    won,
    slashed,
  });

  // 3. x402 unpaid -> 402 challenge
  const x402UnpaidRes = await fetch(`${BASE}/api/x402/dispute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: "AI ajanı API yanıtı SLA şartını sağladı mı?",
      optionA: "EVET",
      optionB: "HAYIR",
    }),
  });
  assert(x402UnpaidRes.status === 402, `Expected 402 unpaid, got ${x402UnpaidRes.status}`);
  const challenge = (await x402UnpaidRes.json()) as Record<string, unknown>;
  assert(challenge.priceUsd === "0.01", "challenge.priceUsd !== 0.01");
  console.log("3a. POST /api/x402/dispute (unpaid) -> HTTP 402 OK");

  // 4. x402 paid (agent demo real testnet tx, honestly tagged native-fallback)
  const x402PaidRes = await fetch(`${BASE}/api/x402/dispute`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-X402-AGENT-DEMO": "true",
    },
    body: JSON.stringify({
      question: "AI ajanı API yanıtı SLA şartını sağladı mı?",
      optionA: "EVET",
      optionB: "HAYIR",
      honestChoice: 0,
      trollCount: 3,
    }),
  });
  assert(x402PaidRes.status === 200, `Expected 200 paid x402, got ${x402PaidRes.status}`);
  const x402Result = (await x402PaidRes.json()) as Record<string, unknown>;
  assert(typeof x402Result.paymentTxHash === "string", "missing paymentTxHash");
  assert(typeof x402Result.settleTxHash === "string", "missing x402 settleTxHash");
  console.log("3b. POST /api/x402/dispute (paid) -> HTTP 200 OK:", JSON.stringify(x402Result));

  // 5. Admin oracle tamper
  const tamperRes = await fetch(`${BASE}/api/admin-oracle/tamper`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ targetOutcome: 1 }),
  });
  assert(tamperRes.status === 200, `/api/admin-oracle/tamper returned ${tamperRes.status}`);
  const tamper = (await tamperRes.json()) as Record<string, unknown>;
  console.log("4. POST /api/admin-oracle/tamper OK:", JSON.stringify(tamper));

  console.log("ALL SMOKE TESTS PASSED!");
}

main().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});

import { parseEther, type Hash } from "viem";
import { config } from "./config.js";
import { botAccounts, deployerAccount, withOrchestrationLock } from "./orchestrator.js";
import { monadTestnet, sendRawTxSyncWithFallback, withRpcFailover } from "./rpc.js";

const usedPaymentTxHashes = new Set<string>();
const pendingPaymentTxHashes = new Set<string>();
const MIN_NATIVE_PAYMENT_WEI = parseEther("0.001");

export interface X402Challenge {
  status: 402;
  priceUsd: string;
  network: string;
  chainId: number;
  facilitator: string;
  description: string;
  accepts: Array<{
    scheme: string;
    network: string;
    asset: string;
    amount: string;
    payTo: string;
    maxTimeoutSeconds: number;
    extra: { name: string; version: string };
  }>;
}

export function buildX402Challenge(resourceUrl: string): X402Challenge {
  void resourceUrl;
  return {
    status: 402,
    priceUsd: "0.01",
    network: "monad-testnet",
    chainId: config.chainId,
    facilitator: config.x402Facilitator,
    description: "Mizan 6s Schelling micro-arbitration dispute fee ($0.01)",
    accepts: [
      {
        scheme: "exact",
        network: `eip155:${config.chainId}`,
        asset: config.usdcTestnet,
        amount: "10000", // 0.01 USDC (6 decimals)
        payTo: deployerAccount.address,
        maxTimeoutSeconds: 60,
        extra: { name: "USDC", version: "2" },
      },
    ],
  };
}

export function encodePaymentRequiredHeader(challenge: X402Challenge): string {
  return Buffer.from(
    JSON.stringify({
      x402Version: 2,
      accepts: challenge.accepts,
      error: "Payment Required",
    }),
    "utf8",
  ).toString("base64");
}

export interface VerifiedPayment {
  paymentMode: "x402-facilitator" | "native-fallback";
  paymentTxHash: Hash;
}

/**
 * Verifies & settles an x402 payment header via the official Monad hosted facilitator:
 *   https://x402-facilitator.molandak.org
 */
export async function settleViaFacilitator(
  paymentHeader: string,
  resourceUrl: string,
  challenge: X402Challenge,
): Promise<VerifiedPayment> {
  const decoded = JSON.parse(Buffer.from(paymentHeader, "base64").toString("utf8")) as Record<string, unknown>;
  const requirement = challenge.accepts[0];
  const body = {
    x402Version: 2,
    paymentPayload: {
      ...decoded,
      resource: {
        url: resourceUrl,
        description: challenge.description,
        mimeType: "application/json",
      },
    },
    paymentRequirements: requirement,
  };

  const verifyRes = await fetch(`${config.x402Facilitator}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!verifyRes.ok) {
    throw new Error(`Facilitator /verify failed (${verifyRes.status}): ${await verifyRes.text()}`);
  }
  const verifyJson = (await verifyRes.json()) as { isValid?: boolean; invalidReason?: string };
  if (verifyJson.isValid !== true) {
    throw new Error(`Facilitator rejected payment: ${verifyJson.invalidReason || "invalid response"}`);
  }

  const settleRes = await fetch(`${config.x402Facilitator}/settle`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  if (!settleRes.ok) {
    throw new Error(`Facilitator /settle failed (${settleRes.status}): ${await settleRes.text()}`);
  }
  const settleJson = (await settleRes.json()) as { success?: boolean; transaction?: string; errorReason?: string };
  if (
    settleJson.success !== true ||
    typeof settleJson.transaction !== "string" ||
    !/^0x[0-9a-fA-F]{64}$/.test(settleJson.transaction)
  ) {
    throw new Error(`Facilitator settle unsuccessful: ${settleJson.errorReason || "missing valid tx hash"}`);
  }

  const txKey = settleJson.transaction.toLowerCase();
  if (usedPaymentTxHashes.has(txKey)) {
    throw new Error("Facilitator payment transaction hash already consumed");
  }
  usedPaymentTxHashes.add(txKey);

  return {
    paymentMode: "x402-facilitator",
    paymentTxHash: settleJson.transaction as Hash,
  };
}

/**
 * Honest native Testnet MON fallback verification (used when facilitator is unavailable
 * or client pays directly in MON).
 */
export async function verifyNativeFallbackTx(txHashRaw: string): Promise<VerifiedPayment> {
  const txHash = txHashRaw.trim() as Hash;
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    throw new Error("Invalid X-MONAD-PAYMENT-TX hash format");
  }
  const key = txHash.toLowerCase();
  if (usedPaymentTxHashes.has(key) || pendingPaymentTxHashes.has(key)) {
    throw new Error("Payment transaction hash already consumed or in progress");
  }
  pendingPaymentTxHashes.add(key);

  try {
    const { tx, receipt } = await withRpcFailover(async (client) => {
      const [t, r] = await Promise.all([
        client.getTransaction({ hash: txHash }),
        client.getTransactionReceipt({ hash: txHash }),
      ]);
      return { tx: t, receipt: r };
    });

    if (receipt.status !== "success") {
      throw new Error("Payment transaction reverted on-chain");
    }
    if (!tx.to || tx.to.toLowerCase() !== deployerAccount.address.toLowerCase()) {
      throw new Error(`Payment must go to ${deployerAccount.address}`);
    }
    if (tx.value < MIN_NATIVE_PAYMENT_WEI) {
      throw new Error("Payment value must be at least 0.001 MON");
    }

    usedPaymentTxHashes.add(key);
    return {
      paymentMode: "native-fallback",
      paymentTxHash: txHash,
    };
  } finally {
    pendingPaymentTxHashes.delete(key);
  }
}

/**
 * Executes a real on-chain 0.001 MON agent demo payment on Monad Testnet
 * serialized through the orchestration lock to prevent bot nonce collisions,
 * honestly labeled `paymentMode: "native-fallback"`.
 */
export async function executeAgentDemoNativePayment(): Promise<VerifiedPayment> {
  return withOrchestrationLock(async () => {
    const payer = botAccounts[0];
    const [nonce, gasPrice] = await withRpcFailover((client) =>
      Promise.all([
        client.getTransactionCount({ address: payer.address, blockTag: "pending" }),
        client.getGasPrice(),
      ]),
    );
    const maxFeePerGas = (gasPrice * 12n) / 10n;
    const maxPriorityFeePerGas = gasPrice / 10n > 0n ? gasPrice / 10n : 1_000_000_000n;

    const signed = await payer.signTransaction!({
      chainId: monadTestnet.id,
      to: deployerAccount.address,
      value: MIN_NATIVE_PAYMENT_WEI,
      gas: 21_000n,
      nonce,
      maxFeePerGas: maxFeePerGas > maxPriorityFeePerGas ? maxFeePerGas : maxPriorityFeePerGas * 2n,
      maxPriorityFeePerGas,
      type: "eip1559",
    });
    const res = await sendRawTxSyncWithFallback(signed);
    if (res.receipt.status !== "success") {
      throw new Error(`Agent demo payment reverted: ${res.hash}`);
    }
    usedPaymentTxHashes.add(res.hash.toLowerCase());
    return {
      paymentMode: "native-fallback",
      paymentTxHash: res.hash,
    };
  });
}

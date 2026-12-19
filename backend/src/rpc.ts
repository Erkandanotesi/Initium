import {
  createPublicClient,
  defineChain,
  http,
  keccak256,
  type Hash,
  type Hex,
  type PublicClient,
  type TransactionReceipt,
} from "viem";
import { config } from "./config.js";

export const monadTestnet = defineChain({
  id: config.chainId,
  name: "Monad Testnet",
  nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
  rpcUrls: {
    default: { http: [config.rpcPrimary, config.rpcFallback] },
    public: { http: [config.rpcPrimary, config.rpcFallback] },
  },
  blockExplorers: {
    default: { name: "Monad Explorer", url: config.explorerBaseUrl },
  },
  testnet: true,
});

const primaryClient = createPublicClient({
  chain: monadTestnet,
  cacheTime: 0,
  pollingInterval: 200,
  transport: http(config.rpcPrimary, {
    timeout: 8_000,
    retryCount: 0,
    batch: { batchSize: 20, wait: 25 },
  }),
});

const fallbackClient = createPublicClient({
  chain: monadTestnet,
  cacheTime: 0,
  pollingInterval: 200,
  transport: http(config.rpcFallback, {
    timeout: 8_000,
    retryCount: 0,
    batch: { batchSize: 20, wait: 25 },
  }),
});

const clients: Array<{ url: string; client: PublicClient }> = [
  { url: config.rpcPrimary, client: primaryClient },
  { url: config.rpcFallback, client: fallbackClient },
];

let activeIndex = 0;

export function getActiveRpcUrl(): string {
  return clients[activeIndex].url;
}

export function getActiveClient(): PublicClient {
  return clients[activeIndex].client;
}

function isFailoverError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|503|502|504|timeout|fetch failed|ECONNRESET|ENOTFOUND|rate limit|socket hang up/i.test(msg);
}

export async function withRpcFailover<T>(fn: (client: PublicClient, rpcUrl: string) => Promise<T>): Promise<T> {
  const backoffs = [0, 350, 900, 1800];
  let lastErr: unknown;
  for (let attempt = 0; attempt < backoffs.length; attempt++) {
    if (backoffs[attempt] > 0) {
      await sleep(backoffs[attempt]);
    }
    const idx = (activeIndex + attempt) % clients.length;
    try {
      const res = await fn(clients[idx].client, clients[idx].url);
      activeIndex = idx;
      return res;
    } catch (err) {
      lastErr = err;
      if (!isFailoverError(err)) throw err;
      activeIndex = (idx + 1) % clients.length;
    }
  }
  throw lastErr;
}

function normalizeReceipt(raw: Record<string, unknown>): TransactionReceipt {
  const toBigInt = (v: unknown, fallback = 0n): bigint => {
    if (typeof v === "bigint") return v;
    if (typeof v === "number") return BigInt(v);
    if (typeof v === "string" && v.length > 0) return BigInt(v);
    return fallback;
  };
  const statusRaw = raw.status;
  const status =
    statusRaw === "success" || statusRaw === "0x1" || statusRaw === 1 || statusRaw === 1n ? "success" : "reverted";

  const logsRaw = Array.isArray(raw.logs) ? (raw.logs as Array<Record<string, unknown>>) : [];
  const logs = logsRaw.map((l) => ({
    address: l.address as `0x${string}`,
    blockHash: l.blockHash as `0x${string}`,
    blockNumber: toBigInt(l.blockNumber),
    data: l.data as Hex,
    logIndex: Number(toBigInt(l.logIndex)),
    removed: Boolean(l.removed),
    topics: (l.topics || []) as [`0x${string}`, ...`0x${string}`[]] | [],
    transactionHash: l.transactionHash as Hash,
    transactionIndex: Number(toBigInt(l.transactionIndex)),
  }));

  return {
    blockHash: raw.blockHash as `0x${string}`,
    blockNumber: toBigInt(raw.blockNumber),
    contractAddress: (raw.contractAddress as `0x${string}` | null) ?? null,
    cumulativeGasUsed: toBigInt(raw.cumulativeGasUsed),
    effectiveGasPrice: toBigInt(raw.effectiveGasPrice),
    from: raw.from as `0x${string}`,
    gasUsed: toBigInt(raw.gasUsed),
    logs,
    logsBloom: raw.logsBloom as `0x${string}`,
    status,
    to: (raw.to as `0x${string}` | null) ?? null,
    transactionHash: raw.transactionHash as Hash,
    transactionIndex: Number(toBigInt(raw.transactionIndex)),
    type: (raw.type as TransactionReceipt["type"]) || "eip1559",
  };
}

export interface SendTxResult {
  hash: Hash;
  receipt: TransactionReceipt;
  usedSync: boolean;
  rpcUrl: string;
}

/**
 * Broadcasts a signed raw transaction via Monad's `eth_sendRawTransactionSync` first.
 * Falls back automatically to `eth_sendRawTransaction` + fast receipt polling (cacheTime: 0)
 * if the RPC returns 429/503/method-not-supported or times out.
 */
export async function sendRawTxSyncWithFallback(signedTx: Hex): Promise<SendTxResult> {
  const precomputedHash = keccak256(signedTx);
  return withRpcFailover(async (client, rpcUrl) => {
    try {
      const rawReceipt = (await client.request({
        method: "eth_sendRawTransactionSync" as never,
        params: [signedTx] as never,
      })) as Record<string, unknown> | null;

      if (rawReceipt && typeof rawReceipt === "object" && rawReceipt.transactionHash) {
        const receipt = normalizeReceipt(rawReceipt);
        return { hash: receipt.transactionHash, receipt, usedSync: true, rpcUrl };
      }
    } catch (syncErr) {
      const msg = syncErr instanceof Error ? syncErr.message : String(syncErr);
      if (/already known/i.test(msg)) {
        const receipt = await client.waitForTransactionReceipt({
          hash: precomputedHash,
          pollingInterval: 200,
          timeout: 25_000,
        });
        return { hash: precomputedHash, receipt, usedSync: false, rpcUrl };
      }
      // Fail over immediately on transient RPC/rate-limit/timeout errors instead of doubling wait on same RPC.
      if (isFailoverError(syncErr) || /insufficient funds|nonce too low|intrinsic gas/i.test(msg)) {
        throw syncErr;
      }
      // Method unsupported (-32601) or unexpected sync response -> fall through to standard sendRawTransaction.
    }

    try {
      const hash = await client.sendRawTransaction({ serializedTransaction: signedTx });
      const receipt = await client.waitForTransactionReceipt({
        hash,
        pollingInterval: 200,
        timeout: 25_000,
      });
      return { hash, receipt, usedSync: false, rpcUrl };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/already known/i.test(msg)) {
        const receipt = await client.waitForTransactionReceipt({
          hash: precomputedHash,
          pollingInterval: 200,
          timeout: 25_000,
        });
        return { hash: precomputedHash, receipt, usedSync: false, rpcUrl };
      }
      throw err;
    }
  });
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitUntilBlock(
  targetExclusive: bigint,
  onTick?: (current: bigint) => void,
  knownBlock?: bigint,
): Promise<bigint> {
  if (knownBlock !== undefined && knownBlock > targetExclusive) {
    onTick?.(knownBlock);
    return knownBlock;
  }
  if (knownBlock !== undefined) {
    onTick?.(knownBlock);
    const initialRemaining = Number(targetExclusive - knownBlock + 1n);
    const initialWait = Math.min(1_000, Math.max(250, (initialRemaining - 1) * 300));
    await sleep(initialWait);
  }
  while (true) {
    const current = await withRpcFailover((client) => client.getBlockNumber());
    onTick?.(current);
    if (current > targetExclusive) return current;
    const remaining = Number(targetExclusive - current + 1n);
    // Keep polling snappy enough to enter the 8-block reveal window on block +1.
    const waitMs = Math.min(600, Math.max(250, remaining * 220));
    await sleep(waitMs);
  }
}

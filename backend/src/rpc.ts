import {
  createPublicClient,
  defineChain,
  encodeFunctionData,
  http,
  keccak256,
  type Abi,
  type Address,
  type Hash,
  type Hex,
  type PublicClient,
  type TransactionReceipt,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { config } from "./config.js";

export const monadTestnet = defineChain({
  id: config.chainId,
  name: "Monad Testnet",
  nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
  rpcUrls: {
    default: { http: [config.rpcPrimary, config.rpcFallback, config.rpcTertiary] },
    public: { http: [config.rpcPrimary, config.rpcFallback, config.rpcTertiary] },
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
    timeout: 10_000,
    retryCount: 0,
  }),
});

const fallbackClient = createPublicClient({
  chain: monadTestnet,
  cacheTime: 0,
  pollingInterval: 200,
  transport: http(config.rpcFallback, {
    timeout: 10_000,
    retryCount: 0,
  }),
});

const tertiaryClient = createPublicClient({
  chain: monadTestnet,
  cacheTime: 0,
  pollingInterval: 200,
  transport: http(config.rpcTertiary, {
    timeout: 10_000,
    retryCount: 0,
  }),
});

const clients: Array<{ url: string; client: PublicClient }> = [
  { url: config.rpcPrimary, client: primaryClient },
  { url: config.rpcFallback, client: fallbackClient },
  { url: config.rpcTertiary, client: tertiaryClient },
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
  if (/insufficient funds|nonce too low|intrinsic gas|missing or invalid parameters|invalid params/i.test(msg)) {
    return false;
  }
  return /429|503|502|504|timeout|fetch failed|ECONNRESET|ENOTFOUND|rate limit|socket hang up|too many requests|unexpected token|http request failed/i.test(
    msg,
  );
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRpcFailover<T>(fn: (client: PublicClient, rpcUrl: string) => Promise<T>): Promise<T> {
  const backoffs = [0, 450, 1100, 2200, 3500];
  let lastErr: unknown;
  for (let attempt = 0; attempt < backoffs.length; attempt++) {
    if (backoffs[attempt] > 0) await sleep(backoffs[attempt]);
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
    address: l.address as Address,
    blockHash: l.blockHash as Hash,
    blockNumber: toBigInt(l.blockNumber),
    data: l.data as Hex,
    logIndex: Number(toBigInt(l.logIndex)),
    removed: Boolean(l.removed),
    topics: (l.topics || []) as [Hex, ...Hex[]] | [],
    transactionHash: l.transactionHash as Hash,
    transactionIndex: Number(toBigInt(l.transactionIndex)),
  }));

  return {
    blockHash: raw.blockHash as Hash,
    blockNumber: toBigInt(raw.blockNumber),
    contractAddress: (raw.contractAddress as Address | null) ?? null,
    cumulativeGasUsed: toBigInt(raw.cumulativeGasUsed),
    effectiveGasPrice: toBigInt(raw.effectiveGasPrice),
    from: raw.from as Address,
    gasUsed: toBigInt(raw.gasUsed),
    logs,
    logsBloom: raw.logsBloom as Hex,
    status,
    to: (raw.to as Address | null) ?? null,
    transactionHash: raw.transactionHash as Hash,
    transactionIndex: Number(toBigInt(raw.transactionIndex)),
    type: (raw.type as TransactionReceipt["type"]) || "eip1559",
  };
}

export interface SendTxResult {
  hash: Hash;
  receipt: TransactionReceipt;
  usedSync: boolean;
  elapsedMs: number;
  rpcUrl: string;
}

export async function sendRawTxSyncWithFallback(signedTx: Hex): Promise<SendTxResult> {
  const precomputedHash = keccak256(signedTx);
  const startedAt = Date.now();
  return withRpcFailover(async (client, rpcUrl) => {
    try {
      const rawReceipt = (await client.request({
        method: "eth_sendRawTransactionSync" as never,
        params: [signedTx] as never,
      })) as Record<string, unknown> | null;

      if (rawReceipt && typeof rawReceipt === "object" && rawReceipt.transactionHash) {
        const receipt = normalizeReceipt(rawReceipt);
        return { hash: receipt.transactionHash, receipt, usedSync: true, elapsedMs: Date.now() - startedAt, rpcUrl };
      }
    } catch (syncErr) {
      const msg = syncErr instanceof Error ? syncErr.message : String(syncErr);
      if (/already known/i.test(msg)) {
        const receipt = await client.waitForTransactionReceipt({
          hash: precomputedHash,
          pollingInterval: 200,
          timeout: 30_000,
        });
        return { hash: precomputedHash, receipt, usedSync: false, elapsedMs: Date.now() - startedAt, rpcUrl };
      }
      if (
        isFailoverError(syncErr) ||
        /insufficient funds|nonce too low|intrinsic gas|missing or invalid parameters|invalid params/i.test(msg)
      ) {
        throw syncErr;
      }
    }

    try {
      const hash = await client.sendRawTransaction({ serializedTransaction: signedTx });
      const receipt = await client.waitForTransactionReceipt({
        hash,
        pollingInterval: 200,
        timeout: 30_000,
      });
      return { hash, receipt, usedSync: false, elapsedMs: Date.now() - startedAt, rpcUrl };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/already known/i.test(msg)) {
        const receipt = await client.waitForTransactionReceipt({
          hash: precomputedHash,
          pollingInterval: 200,
          timeout: 30_000,
        });
        return { hash: precomputedHash, receipt, usedSync: false, elapsedMs: Date.now() - startedAt, rpcUrl };
      }
      throw err;
    }
  });
}

let cachedGasPrice: { value: bigint; fetchedAt: number } | null = null;
async function getGasPrice(): Promise<bigint> {
  if (cachedGasPrice && Date.now() - cachedGasPrice.fetchedAt < 10_000) {
    return cachedGasPrice.value;
  }
  const gp = await withRpcFailover((c) => c.getGasPrice());
  const bumped = (gp * 115n) / 100n;
  cachedGasPrice = { value: bumped, fetchedAt: Date.now() };
  return bumped;
}

class AccountTxSender {
  readonly account: PrivateKeyAccount;
  private nonce: number | null = null;
  private tail: Promise<unknown> = Promise.resolve();

  constructor(privateKey: Hex) {
    this.account = privateKeyToAccount(privateKey);
  }

  private async getNextNonce(forceRefresh = false): Promise<number> {
    if (forceRefresh || this.nonce === null) {
      this.nonce = await withRpcFailover((c) =>
        c.getTransactionCount({ address: this.account.address, blockTag: "pending" }),
      );
    }
    return this.nonce;
  }

  enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.tail.then(fn, fn);
    this.tail = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async sendContractTx(params: {
    to: Address;
    abi: Abi;
    functionName: string;
    args?: readonly unknown[];
    value?: bigint;
    gas?: bigint;
  }): Promise<SendTxResult> {
    return this.enqueue(async () => {
      const data = encodeFunctionData({
        abi: params.abi,
        functionName: params.functionName,
        args: params.args ?? [],
      });

      const gasPrice = await getGasPrice();
      const gas = params.gas ?? 550_000n;

      for (let attempt = 0; attempt < 2; attempt++) {
        const nonce = await this.getNextNonce(attempt > 0);
        try {
          const signedTx = await this.account.signTransaction({
            chainId: config.chainId,
            to: params.to,
            data,
            value: params.value ?? 0n,
            gas,
            gasPrice,
            nonce,
            type: "legacy",
          });
          const res = await sendRawTxSyncWithFallback(signedTx);
          this.nonce = nonce + 1;
          if (res.receipt.status !== "success") {
            throw new Error(`Transaction reverted on-chain (${params.functionName}): ${res.hash}`);
          }
          return res;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (attempt === 0 && /nonce too low|already known|replacement transaction underpriced/i.test(msg)) {
            this.nonce = null;
            continue;
          }
          this.nonce = null;
          throw err;
        }
      }
      throw new Error(`Failed to send ${params.functionName}`);
    });
  }

  async sendValueTransfer(to: Address, value: bigint): Promise<SendTxResult> {
    return this.enqueue(async () => {
      const gasPrice = await getGasPrice();
      const gas = 25_000n;

      for (let attempt = 0; attempt < 2; attempt++) {
        const nonce = await this.getNextNonce(attempt > 0);
        try {
          const signedTx = await this.account.signTransaction({
            chainId: config.chainId,
            to,
            data: "0x",
            value,
            gas,
            gasPrice,
            nonce,
            type: "legacy",
          });
          const res = await sendRawTxSyncWithFallback(signedTx);
          this.nonce = nonce + 1;
          if (res.receipt.status !== "success") {
            throw new Error(`Value transfer reverted on-chain: ${res.hash}`);
          }
          return res;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (attempt === 0 && /nonce too low|already known|replacement transaction underpriced/i.test(msg)) {
            this.nonce = null;
            continue;
          }
          this.nonce = null;
          throw err;
        }
      }
      throw new Error(`Failed to send value transfer to ${to}`);
    });
  }
}

export const relayerSender = new AccountTxSender(config.relayerPrivateKey);
export const botSenders = config.botPrivateKeys.map((pk) => new AccountTxSender(pk));
export const deployerSender = new AccountTxSender(config.deployerPrivateKey);

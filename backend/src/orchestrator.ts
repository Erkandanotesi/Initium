import {
  decodeEventLog,
  encodeFunctionData,
  formatEther,
  keccak256,
  parseEther,
  toBytes,
  type Address,
  type Hash,
  type LocalAccount,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { MIZAN_ORACLE_ABI } from "./abi.js";
import { config } from "./config.js";
import { computeCommitment, deriveDeterministicSalt } from "./eip712Salt.js";
import { monadTestnet, sendRawTxSyncWithFallback, waitUntilBlock, withRpcFailover } from "./rpc.js";

export type JurorStatus = "PENDING" | "COMMITTED" | "REVEALED" | "WON" | "SLASHED";
export type RoundPhase = "COMMIT" | "REVEAL" | "SETTLED";

export interface JurorRecord {
  address: Address;
  label: string;
  role: "honest" | "troll";
  choice: 0 | 1;
  commitTx: Hash | null;
  revealTx: Hash | null;
  slashedMon: string;
  payoutMon: string;
  status: JurorStatus;
}

export interface RoundRecord {
  roundId: number;
  mode: "live";
  question: string;
  optionA: string;
  optionB: string;
  phase: RoundPhase;
  blocksLeft: number;
  commitEndBlock: number;
  revealEndBlock: number;
  votesA: number;
  votesB: number;
  winningChoice: number | null;
  totalStakedMon: string;
  totalSlashedMon: string;
  rewardPerWinnerMon: string;
  settleTxHash: Hash | null;
  elapsedMs: number;
  totalGasUsed: string;
  estimatedCostUsd: string;
  explorerBaseUrl: string;
  jurors: JurorRecord[];
  openTxHash?: Hash;
  syncTxCount?: number;
  fallbackTxCount?: number;
  error?: string;
}

export interface StartDemoInput {
  question?: string;
  optionA?: string;
  optionB?: string;
  honestChoice?: 0 | 1;
  trollCount?: number;
}

// Tight gas limits because Monad bills based on gasLimit, not only gasUsed.
const GAS_OPEN_ROUND = 200_000n;
const GAS_COMMIT = 110_000n;
const GAS_REVEAL = 110_000n;
const GAS_SETTLE = 500_000n;

const STAKE_WEI = parseEther(config.stakeMon);

export const deployerAccount: LocalAccount = privateKeyToAccount(config.deployerPrivateKey);
export const botAccounts: LocalAccount[] = config.botPrivateKeys.map((pk) => privateKeyToAccount(pk));

const roundsMap = new Map<number, RoundRecord>();
const roundPromises = new Map<number, Promise<RoundRecord>>();

let orchestrationQueue: Promise<unknown> = Promise.resolve();

export function withOrchestrationLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = orchestrationQueue.then(fn, fn);
  orchestrationQueue = next.catch(() => undefined);
  return next;
}

function formatMonFixed(wei: bigint, maxDecimals = 6): string {
  if (wei === 0n) return "0";
  const str = formatEther(wei);
  const [intPart, fracPart = ""] = str.split(".");
  if (!fracPart) return intPart;
  const trimmed = fracPart.slice(0, maxDecimals);
  return trimmed ? `${intPart}.${trimmed}` : intPart;
}

async function getGasFees() {
  return withRpcFailover(async (client) => {
    const gasPrice = await client.getGasPrice();
    // Slight headroom to avoid underpriced rejections during bursts
    const maxFeePerGas = (gasPrice * 12n) / 10n;
    const maxPriorityFeePerGas = gasPrice / 10n > 0n ? gasPrice / 10n : 1_000_000_000n;
    return {
      maxFeePerGas: maxFeePerGas > maxPriorityFeePerGas ? maxFeePerGas : maxPriorityFeePerGas * 2n,
      maxPriorityFeePerGas,
    };
  });
}

async function signContractCall(params: {
  account: LocalAccount;
  data: `0x${string}`;
  value?: bigint;
  gas: bigint;
  nonce?: number;
  maxFeePerGas: bigint;
  maxPriorityFeePerGas: bigint;
}) {
  const nonce =
    params.nonce ??
    (await withRpcFailover((client) =>
      client.getTransactionCount({ address: params.account.address, blockTag: "pending" }),
    ));

  return params.account.signTransaction!({
    chainId: monadTestnet.id,
    to: config.contractAddress,
    data: params.data,
    value: params.value ?? 0n,
    gas: params.gas,
    nonce,
    maxFeePerGas: params.maxFeePerGas,
    maxPriorityFeePerGas: params.maxPriorityFeePerGas,
    type: "eip1559",
  });
}

export function getRound(roundId: number): RoundRecord | undefined {
  return roundsMap.get(roundId);
}

export function getLatestRound(): RoundRecord | undefined {
  let maxId = -1;
  for (const id of roundsMap.keys()) {
    if (id > maxId) maxId = id;
  }
  return maxId >= 0 ? roundsMap.get(maxId) : undefined;
}

export async function waitForRoundSettled(roundId: number): Promise<RoundRecord> {
  const p = roundPromises.get(roundId);
  if (p) return p;
  const r = roundsMap.get(roundId);
  if (r) return r;
  throw new Error(`Round ${roundId} not found`);
}

export async function startDemoRound(input: StartDemoInput = {}): Promise<{
  roundId: number;
  openTxHash: Hash;
  commitEndBlock: number;
  revealEndBlock: number;
  mode: "live";
}> {
  const question = input.question?.trim() || "Bu teslimatta kurye paketi hasarsız ve zamanında teslim etti mi?";
  const optionA = input.optionA?.trim() || "EVET (Teslim edildi)";
  const optionB = input.optionB?.trim() || "HAYIR (İtiraz haklı)";
  const honestChoice: 0 | 1 = input.honestChoice === 1 ? 1 : 0;
  const trollChoice: 0 | 1 = honestChoice === 0 ? 1 : 0;
  const trollCount = Math.max(0, Math.min(botAccounts.length, Number.isInteger(input.trollCount) ? input.trollCount! : 3));

  const startedAt = Date.now();
  const questionHash = keccak256(toBytes(`${question}|${optionA}|${optionB}`));

  // Acquire the mutex only inside open+run initiation? Wait: openRound uses deployer nonce,
  // so serialize openRound + bot lifecycle cleanly via the lock.
  let openResolve!: (value: {
    roundId: number;
    openTxHash: Hash;
    commitEndBlock: number;
    revealEndBlock: number;
    mode: "live";
  }) => void;
  let openReject!: (reason?: unknown) => void;
  const openReady = new Promise<{
    roundId: number;
    openTxHash: Hash;
    commitEndBlock: number;
    revealEndBlock: number;
    mode: "live";
  }>((resolve, reject) => {
    openResolve = resolve;
    openReject = reject;
  });

  const job = withOrchestrationLock(async () => {
    let totalGasUsed = 0n;
    let totalWeiFee = 0n;
    let syncTxCount = 0;
    let fallbackTxCount = 0;

    const recordTxStats = (
      usedSync: boolean,
      gasUsed: bigint,
      effectiveGasPrice: bigint,
      gasLimitForBilling: bigint,
    ) => {
      if (usedSync) syncTxCount += 1;
      else fallbackTxCount += 1;
      totalGasUsed += gasUsed;
      // Monad bills based on gasLimit, so compute fee honestly from billed gasLimit.
      totalWeiFee += gasLimitForBilling * effectiveGasPrice;
    };

      let roundId = -1;
      let commitEndBlock = 0n;
      let revealEndBlock = 0n;
      let openTxHash: Hash;
      let maxCommitBlock = 0n;

    try {
      const fees = await getGasFees();
      const openData = encodeFunctionData({
        abi: MIZAN_ORACLE_ABI,
        functionName: "openRound",
        args: [questionHash, config.commitBlocks, config.revealBlocks, STAKE_WEI],
      });
      const signedOpen = await signContractCall({
        account: deployerAccount,
        data: openData,
        gas: GAS_OPEN_ROUND,
        ...fees,
      });
      const openResult = await sendRawTxSyncWithFallback(signedOpen);
      openTxHash = openResult.hash;
      maxCommitBlock = openResult.receipt.blockNumber;
      recordTxStats(openResult.usedSync, openResult.receipt.gasUsed, openResult.receipt.effectiveGasPrice, GAS_OPEN_ROUND);

      for (const log of openResult.receipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: MIZAN_ORACLE_ABI,
            data: log.data,
            topics: log.topics,
          });
          if (decoded.eventName === "RoundOpened") {
            const args = decoded.args as {
              roundId: bigint;
              commitEndBlock: bigint;
              revealEndBlock: bigint;
            };
            roundId = Number(args.roundId);
            commitEndBlock = args.commitEndBlock;
            revealEndBlock = args.revealEndBlock;
            break;
          }
        } catch {
          // ignore unrelated logs
        }
      }

      if (roundId < 0) {
        throw new Error(`RoundOpened event not found in openRound tx ${openTxHash}`);
      }
    } catch (err) {
      openReject(err);
      throw err;
    }

    const honestCount = botAccounts.length - trollCount;
    const jurors: JurorRecord[] = botAccounts.map((acc, idx) => {
      const isHonest = idx < honestCount;
      return {
        address: acc.address,
        label: isHonest ? `Hakem #${idx + 1}` : `Trol #${idx + 1}`,
        role: isHonest ? "honest" : "troll",
        choice: isHonest ? honestChoice : trollChoice,
        commitTx: null,
        revealTx: null,
        slashedMon: "0",
        payoutMon: "0",
        status: "PENDING",
      };
    });

    const record: RoundRecord = {
      roundId,
      mode: "live",
      question,
      optionA,
      optionB,
      phase: "COMMIT",
      blocksLeft: Number(config.commitBlocks + config.revealBlocks),
      commitEndBlock: Number(commitEndBlock),
      revealEndBlock: Number(revealEndBlock),
      votesA: 0,
      votesB: 0,
      winningChoice: null,
      totalStakedMon: "0.0000",
      totalSlashedMon: "0",
      rewardPerWinnerMon: "0",
      settleTxHash: null,
      elapsedMs: 0,
      totalGasUsed: "0",
      estimatedCostUsd: "0",
      explorerBaseUrl: config.explorerBaseUrl,
      jurors,
      openTxHash,
      syncTxCount,
      fallbackTxCount,
    };

    roundsMap.set(roundId, record);
    openResolve({
      roundId,
      openTxHash,
      commitEndBlock: Number(commitEndBlock),
      revealEndBlock: Number(revealEndBlock),
      mode: "live",
    });

    try {
      const roundIdBig = BigInt(roundId);

      // 1. COMMIT PHASE — All 10 bots commit in parallel (OCC-isolated slots, no shared counter)
      const [commitFees, commitNonces] = await Promise.all([
        getGasFees(),
        Promise.all(
          botAccounts.map((acc) =>
            withRpcFailover((client) => client.getTransactionCount({ address: acc.address, blockTag: "pending" })),
          ),
        ),
      ]);

      const commitResults = await Promise.allSettled(
        botAccounts.map(async (acc, idx) => {
          const salt = await deriveDeterministicSalt(acc, roundIdBig);
          const commitment = computeCommitment(roundIdBig, acc.address, jurors[idx].choice, salt);
          const data = encodeFunctionData({
            abi: MIZAN_ORACLE_ABI,
            functionName: "commit",
            args: [roundIdBig, commitment],
          });
          const signed = await signContractCall({
            account: acc,
            data,
            value: STAKE_WEI,
            gas: GAS_COMMIT,
            nonce: commitNonces[idx],
            ...commitFees,
          });
          const res = await sendRawTxSyncWithFallback(signed);
          if (res.receipt.status !== "success") {
            throw new Error(`commit reverted for ${acc.address}`);
          }
          recordTxStats(res.usedSync, res.receipt.gasUsed, res.receipt.effectiveGasPrice, GAS_COMMIT);
          if (res.receipt.blockNumber > maxCommitBlock) maxCommitBlock = res.receipt.blockNumber;
          jurors[idx].commitTx = res.hash;
          jurors[idx].status = "COMMITTED";
          return acc.address;
        }),
      );

      const committedAddresses: Address[] = [];
      for (let i = 0; i < commitResults.length; i++) {
        const res = commitResults[i];
        if (res.status === "fulfilled") {
          committedAddresses.push(res.value);
        } else {
          console.error(`[round ${roundId}] bot #${i + 1} commit failed:`, res.reason);
        }
      }
      record.totalStakedMon = formatMonFixed(STAKE_WEI * BigInt(committedAddresses.length), 4);
      record.syncTxCount = syncTxCount;
      record.fallbackTxCount = fallbackTxCount;
      record.totalGasUsed = totalGasUsed.toString();

      // Pre-sign all 10 reveal transactions in memory (using nonce = commitNonce + 1)
      // while waiting for commitEndBlock, so reveal broadcasts with ZERO extra RPC calls!
      const preSignedReveals = new Array<`0x${string}` | null>(botAccounts.length).fill(null);
      await Promise.all(
        botAccounts.map(async (acc, idx) => {
          if (jurors[idx].status !== "COMMITTED") return;
          // Re-derive EIP-712 salt deterministically (Obscura post-mortem proof)
          const salt = await deriveDeterministicSalt(acc, roundIdBig);
          const data = encodeFunctionData({
            abi: MIZAN_ORACLE_ABI,
            functionName: "reveal",
            args: [roundIdBig, jurors[idx].choice, salt],
          });
          preSignedReveals[idx] = await signContractCall({
            account: acc,
            data,
            gas: GAS_REVEAL,
            nonce: commitNonces[idx] + 1,
            ...commitFees,
          });
        }),
      );

      // Wait until block > commitEndBlock (seeded with latest known block to save RPC calls)
      let maxRevealBlock = await waitUntilBlock(
        commitEndBlock,
        (curr) => {
          const left = Number(revealEndBlock - curr);
          record.blocksLeft = Math.max(0, left);
        },
        maxCommitBlock,
      );
      record.phase = "REVEAL";

      // 2. REVEAL PHASE — Broadcast pre-signed reveals immediately on commitEndBlock + 1
      const revealResults = await Promise.allSettled(
        botAccounts.map(async (acc, idx) => {
          const signed = preSignedReveals[idx];
          if (!signed) return;
          const res = await sendRawTxSyncWithFallback(signed);
          if (res.receipt.status !== "success") {
            throw new Error(
              `reveal reverted for ${acc.address} tx=${res.hash} block=${res.receipt.blockNumber} window=(${commitEndBlock},${revealEndBlock}]`,
            );
          }
          recordTxStats(res.usedSync, res.receipt.gasUsed, res.receipt.effectiveGasPrice, GAS_REVEAL);
          if (res.receipt.blockNumber > maxRevealBlock) maxRevealBlock = res.receipt.blockNumber;
          jurors[idx].revealTx = res.hash;
          jurors[idx].status = "REVEALED";
          if (jurors[idx].choice === 0) record.votesA += 1;
          else record.votesB += 1;
        }),
      );
      for (let i = 0; i < revealResults.length; i++) {
        const res = revealResults[i];
        if (res.status === "rejected") {
          console.error(`[round ${roundId}] bot #${i + 1} reveal failed:`, res.reason);
        }
      }

      record.syncTxCount = syncTxCount;
      record.fallbackTxCount = fallbackTxCount;
      record.totalGasUsed = totalGasUsed.toString();

      // Wait until block > revealEndBlock (seeded with latest reveal receipt block)
      await waitUntilBlock(
        revealEndBlock,
        (curr) => {
          const left = Number(revealEndBlock - curr);
          record.blocksLeft = Math.max(0, left);
        },
        maxRevealBlock,
      );

      // 3. SETTLE PHASE — Deployer triggers permissionless settle(roundId, committedAddresses)
      const settleFees = await getGasFees();
      const settleData = encodeFunctionData({
        abi: MIZAN_ORACLE_ABI,
        functionName: "settle",
        args: [roundIdBig, committedAddresses],
      });
      const signedSettle = await signContractCall({
        account: deployerAccount,
        data: settleData,
        gas: GAS_SETTLE,
        ...settleFees,
      });
      const settleResult = await sendRawTxSyncWithFallback(signedSettle);
      if (settleResult.receipt.status !== "success") {
        throw new Error(`settle reverted: ${settleResult.hash}`);
      }
      recordTxStats(settleResult.usedSync, settleResult.receipt.gasUsed, settleResult.receipt.effectiveGasPrice, GAS_SETTLE);

      record.settleTxHash = settleResult.hash;

      const slashedByAddr = new Map<string, bigint>();
      const paidByAddr = new Map<string, bigint>();

      for (const log of settleResult.receipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: MIZAN_ORACLE_ABI,
            data: log.data,
            topics: log.topics,
          });
          if (decoded.eventName === "RoundSettled") {
            const args = decoded.args as {
              winningChoice: number;
              votesA: number;
              votesB: number;
              totalSlashed: bigint;
              rewardPerWinner: bigint;
            };
            record.winningChoice = Number(args.winningChoice);
            record.votesA = Number(args.votesA);
            record.votesB = Number(args.votesB);
            record.totalSlashedMon = formatMonFixed(args.totalSlashed, 4);
            record.rewardPerWinnerMon = formatMonFixed(args.rewardPerWinner, 6);
          } else if (decoded.eventName === "JurorSlashed") {
            const args = decoded.args as { juror: Address; amount: bigint };
            slashedByAddr.set(args.juror.toLowerCase(), args.amount);
          } else if (decoded.eventName === "RewardPaid") {
            const args = decoded.args as { juror: Address; amount: bigint };
            paidByAddr.set(args.juror.toLowerCase(), args.amount);
          }
        } catch {
          // ignore unrelated logs
        }
      }

      for (const juror of jurors) {
        const key = juror.address.toLowerCase();
        const slashed = slashedByAddr.get(key) ?? 0n;
        const paid = paidByAddr.get(key) ?? 0n;
        if (slashed > 0n) {
          juror.slashedMon = formatMonFixed(slashed, 4);
          juror.payoutMon = "0";
          juror.status = "SLASHED";
        } else if (paid > 0n) {
          juror.slashedMon = "0";
          juror.payoutMon = formatMonFixed(paid, 6);
          juror.status = "WON";
        }
      }

      const elapsedMs = Date.now() - startedAt;
      const totalMonFee = Number(formatEther(totalWeiFee));
      record.elapsedMs = elapsedMs;
      record.totalGasUsed = totalGasUsed.toString();
      record.estimatedCostUsd = (totalMonFee * config.estimatedMonPriceUsd).toFixed(4);
      record.syncTxCount = syncTxCount;
      record.fallbackTxCount = fallbackTxCount;
      record.blocksLeft = 0;
      record.phase = "SETTLED";

      return record;
    } catch (err) {
      record.error = err instanceof Error ? err.message : String(err);
      record.elapsedMs = Date.now() - startedAt;
      console.error(`[round ${roundId}] orchestration error:`, err);
      return record;
    }
  });

  const info = await openReady;
  roundPromises.set(info.roundId, job);
  return info;
}

import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Address, Hex } from "viem";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(repoRoot, ".env") });

interface DeploymentsFile {
  chainId: number;
  network: string;
  mizanOracle: string | null;
  deployer: string | null;
  deployTxHash: string | null;
  verified: boolean;
  rpcPrimary: string;
  rpcFallback: string;
  explorerBaseUrl: string;
  x402Facilitator: string;
  updatedAt: string | null;
}

const deploymentsPath = path.join(repoRoot, "shared", "deployments.json");
const deployments = JSON.parse(fs.readFileSync(deploymentsPath, "utf8")) as DeploymentsFile;

function requireHexKey(value: string | undefined, label: string): Hex {
  if (!value || !/^0x[0-9a-fA-F]{64}$/.test(value.trim())) {
    throw new Error(`Invalid or missing ${label} in .env`);
  }
  return value.trim() as Hex;
}

function parseBotKeys(raw: string | undefined): Hex[] {
  if (!raw) throw new Error("Missing BOT_PRIVATE_KEYS in .env");
  const keys = raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .map((k, idx) => requireHexKey(k, `BOT_PRIVATE_KEYS[${idx}]`));
  if (keys.length !== 10) {
    throw new Error(`Expected exactly 10 BOT_PRIVATE_KEYS, got ${keys.length}`);
  }
  return keys;
}

const contractAddressRaw = process.env.MIZAN_ORACLE_ADDRESS?.trim() || deployments.mizanOracle;
if (!contractAddressRaw || !/^0x[0-9a-fA-F]{40}$/.test(contractAddressRaw)) {
  throw new Error("Missing MIZAN_ORACLE_ADDRESS or shared/deployments.json mizanOracle address");
}

function parsePositiveNumber(raw: string | undefined, fallback: number, label: string): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`Invalid numeric env ${label}: ${raw}`);
  }
  return n;
}

export const config = {
  chainId: parsePositiveNumber(process.env.MONAD_CHAIN_ID, deployments.chainId || 10143, "MONAD_CHAIN_ID"),
  rpcPrimary: process.env.MONAD_TESTNET_RPC?.trim() || deployments.rpcPrimary || "https://testnet-rpc.monad.xyz",
  rpcFallback:
    process.env.MONAD_TESTNET_RPC_FALLBACK?.trim() ||
    deployments.rpcFallback ||
    "https://rpc-testnet.monadinfra.com",
  explorerBaseUrl: (deployments.explorerBaseUrl || "https://testnet.monadexplorer.com").replace(/\/+$/, ""),
  x402Facilitator: (
    process.env.X402_FACILITATOR_URL?.trim() ||
    deployments.x402Facilitator ||
    "https://x402-facilitator.molandak.org"
  ).replace(/\/+$/, ""),
  usdcTestnet: "0x534b2f3A21130d7a60830c2Df862319e593943A3" as Address,
  contractAddress: contractAddressRaw as Address,
  deployerPrivateKey: requireHexKey(process.env.DEPLOYER_PRIVATE_KEY, "DEPLOYER_PRIVATE_KEY"),
  botPrivateKeys: parseBotKeys(process.env.BOT_PRIVATE_KEYS),
  port: parsePositiveNumber(process.env.BACKEND_PORT, 4000, "BACKEND_PORT"),
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  // Estimated USD price per MON for transparent testnet gas cost display
  estimatedMonPriceUsd: parsePositiveNumber(process.env.ESTIMATED_MON_PRICE_USD, 0.05, "ESTIMATED_MON_PRICE_USD"),
  commitBlocks: 8n,
  revealBlocks: 8n,
  stakeMon: "0.01",
  deployments,
} as const;

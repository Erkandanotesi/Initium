import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import type { Address, Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(repoRoot, ".env") });

function readDeploymentsJson(): {
  shadowAuction?: string | null;
  deployer?: string | null;
  relayer?: string | null;
  rpcPrimary?: string;
  rpcFallback?: string;
  explorerBaseUrl?: string;
  x402Facilitator?: string;
} {
  try {
    const raw = fs.readFileSync(path.join(repoRoot, "shared/deployments.json"), "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const deployments = readDeploymentsJson();

function asHexKey(val: string | undefined, name: string): Hex {
  const trimmed = (val ?? "").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(trimmed)) {
    throw new Error(`Missing or invalid private key env var: ${name}`);
  }
  return trimmed as Hex;
}

function asOptionalAddress(val: string | undefined | null): Address | null {
  const trimmed = (val ?? "").trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(trimmed)) return null;
  return trimmed as Address;
}

const botKeysRaw = (process.env.BOT_PRIVATE_KEYS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

if (botKeysRaw.length < 4) {
  throw new Error(`BOT_PRIVATE_KEYS must contain at least 4 keys (found ${botKeysRaw.length})`);
}

const relayerPrivateKey = asHexKey(process.env.RELAYER_PRIVATE_KEY, "RELAYER_PRIVATE_KEY");
const deployerPrivateKey = process.env.DEPLOYER_PRIVATE_KEY?.trim()
  ? asHexKey(process.env.DEPLOYER_PRIVATE_KEY, "DEPLOYER_PRIVATE_KEY")
  : relayerPrivateKey;
const botPrivateKeys = botKeysRaw.map((k, i) => asHexKey(k, `BOT_PRIVATE_KEYS[${i}]`));

const DEFAULT_SHADOW_AUCTION = "0xccb5205ac908f73eaba77c2ebfd59c162f3e0f03" as Address;
const shadowAuctionAddress =
  asOptionalAddress(process.env.SHADOW_AUCTION_ADDRESS) ??
  asOptionalAddress(deployments.shadowAuction) ??
  DEFAULT_SHADOW_AUCTION;

export const config = {
  chainId: Number(process.env.MONAD_CHAIN_ID ?? 10143),
  rpcPrimary: process.env.MONAD_TESTNET_RPC || deployments.rpcPrimary || "https://testnet-rpc.monad.xyz",
  rpcFallback:
    process.env.MONAD_TESTNET_RPC_FALLBACK || deployments.rpcFallback || "https://rpc-testnet.monadinfra.com",
  rpcTertiary: process.env.MONAD_TESTNET_RPC_TERTIARY || "https://monad-testnet.drpc.org",
  explorerBaseUrl: deployments.explorerBaseUrl || "https://testnet.monadexplorer.com",
  x402FacilitatorUrl:
    process.env.X402_FACILITATOR_URL || deployments.x402Facilitator || "https://x402-facilitator.molandak.org",
  port: Number(process.env.PORT ?? process.env.BACKEND_PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN || "https://initium-auction.vercel.app,http://localhost:5173",
  shadowAuctionAddress,
  deployerPrivateKey,
  deployerAddress: privateKeyToAccount(deployerPrivateKey).address,
  relayerPrivateKey,
  relayerAddress: privateKeyToAccount(relayerPrivateKey).address,
  botPrivateKeys,
  botAddresses: botPrivateKeys.map((k) => privateKeyToAccount(k).address),
  monPriceUsd: Number(process.env.MON_PRICE_USD ?? 0.05),
};

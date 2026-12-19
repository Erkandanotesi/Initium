import { formatEther, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { config } from "../src/config.js";
import { monadTestnet, sendRawTxSyncWithFallback, sleep, withRpcFailover } from "../src/rpc.js";

const TARGET_BALANCE = parseEther("1.5");
const MIN_BALANCE = parseEther("1.0");

async function main() {
  const deployer = privateKeyToAccount(config.deployerPrivateKey);
  const bots = config.botPrivateKeys.map((pk) => privateKeyToAccount(pk));

  const deployerBal = await withRpcFailover((c) => c.getBalance({ address: deployer.address }));
  console.log(`Deployer ${deployer.address}: ${formatEther(deployerBal)} MON`);

  const botBalances = await Promise.all(
    bots.map((b) => withRpcFailover((c) => c.getBalance({ address: b.address }))),
  );

  const toFund = bots
    .map((b, i) => ({ bot: b, idx: i + 1, bal: botBalances[i] }))
    .filter((entry) => entry.bal < MIN_BALANCE);

  if (toFund.length === 0) {
    console.log("All 10 bot wallets already hold >= 1.0 MON. Nothing to send.");
    return;
  }

  let [nonce, gasPrice] = await withRpcFailover((c) =>
    Promise.all([
      c.getTransactionCount({ address: deployer.address, blockTag: "pending" }),
      c.getGasPrice(),
    ]),
  );
  const maxFeePerGas = (gasPrice * 12n) / 10n;
  const maxPriorityFeePerGas = gasPrice / 10n > 0n ? gasPrice / 10n : 1_000_000_000n;

  for (const entry of toFund) {
    const topUp = TARGET_BALANCE - entry.bal;
    const signed = await deployer.signTransaction!({
      chainId: monadTestnet.id,
      to: entry.bot.address,
      value: topUp,
      gas: 21_000n,
      nonce: nonce++,
      maxFeePerGas: maxFeePerGas > maxPriorityFeePerGas ? maxFeePerGas : maxPriorityFeePerGas * 2n,
      maxPriorityFeePerGas,
      type: "eip1559",
    });
    const res = await sendRawTxSyncWithFallback(signed);
    if (res.receipt.status !== "success") {
      throw new Error(`Funding bot #${entry.idx} (${entry.bot.address}) failed: ${res.hash}`);
    }
    const role = entry.idx <= 7 ? "honest" : "troll";
    console.log(
      `Funded bot #${entry.idx} (${role}) ${entry.bot.address}: +${formatEther(topUp)} MON | tx=${res.hash} | sync=${res.usedSync}`,
    );
    await sleep(200);
  }

  const finalDeployerBal = await withRpcFailover((c) => c.getBalance({ address: deployer.address }));
  console.log(`Done. Remaining deployer balance: ${formatEther(finalDeployerBal)} MON`);
}

main().catch((err) => {
  console.error("fund-bots failed:", err);
  process.exit(1);
});

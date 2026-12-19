import { encodePacked, keccak256, type Address, type Hex, type LocalAccount } from "viem";
import { config } from "./config.js";

/**
 * Obscura post-mortem protection:
 * Derives the juror's reveal salt deterministically from an EIP-712 signature
 * bound to (chainId, verifyingContract, roundId, juror). No localStorage dependency.
 */
export async function deriveDeterministicSalt(
  account: LocalAccount,
  roundId: bigint,
  verifyingContract: Address = config.contractAddress,
): Promise<Hex> {
  const signature = await account.signTypedData!({
    domain: {
      name: "MizanOracle",
      version: "1",
      chainId: config.chainId,
      verifyingContract,
    },
    types: {
      RevealSalt: [
        { name: "roundId", type: "uint256" },
        { name: "juror", type: "address" },
      ],
    },
    primaryType: "RevealSalt",
    message: {
      roundId,
      juror: account.address,
    },
  });
  return keccak256(signature);
}

/**
 * Matches `MizanOracle.computeCommitment(roundId, juror, choice, salt)` verbatim.
 */
export function computeCommitment(roundId: bigint, juror: Address, choice: 0 | 1, salt: Hex): Hex {
  return keccak256(encodePacked(["uint256", "address", "uint8", "bytes32"], [roundId, juror, choice, salt]));
}

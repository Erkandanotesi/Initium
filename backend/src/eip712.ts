import { encodePacked, keccak256, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { config } from "./config.js";

export function getEip712Domain(verifyingContract: Address = config.shadowAuctionAddress) {
  return {
    name: "InitiumShadowAuction",
    version: "1",
    chainId: BigInt(config.chainId),
    verifyingContract,
  } as const;
}

export function computeBidderTag(auctionId: bigint, ephemeralAddr: Address): Hex {
  return keccak256(encodePacked(["uint256", "address"], [auctionId, ephemeralAddr]));
}

export function computeSyndicateTag(
  auctionId: bigint,
  syndicateId: bigint,
  creatorTag: Hex,
  partnerTag: Hex,
): Hex {
  return keccak256(
    encodePacked(["uint256", "uint256", "bytes32", "bytes32"], [auctionId, syndicateId, creatorTag, partnerTag]),
  );
}

export async function signPlaceBid(
  pk: Hex,
  auctionId: bigint,
  bidAmount: bigint,
  bidderTag: Hex,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "PlaceBid",
    types: {
      PlaceBid: [
        { name: "auctionId", type: "uint256" },
        { name: "bidAmount", type: "uint256" },
        { name: "bidderTag", type: "bytes32" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { auctionId, bidAmount, bidderTag, nonce },
  });
}

export async function signClaimWin(
  pk: Hex,
  auctionId: bigint,
  ephemeralAddr: Address,
  recipient: Address,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "ClaimWin",
    types: {
      ClaimWin: [
        { name: "auctionId", type: "uint256" },
        { name: "ephemeralAddr", type: "address" },
        { name: "recipient", type: "address" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { auctionId, ephemeralAddr, recipient, nonce },
  });
}

export async function signWithdrawAnonymous(
  pk: Hex,
  auctionId: bigint,
  ephemeralAddr: Address,
  recipient: Address,
  amount: bigint,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "WithdrawAnonymous",
    types: {
      WithdrawAnonymous: [
        { name: "auctionId", type: "uint256" },
        { name: "ephemeralAddr", type: "address" },
        { name: "recipient", type: "address" },
        { name: "amount", type: "uint256" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { auctionId, ephemeralAddr, recipient, amount, nonce },
  });
}

export async function signCreateSyndicateListing(
  pk: Hex,
  auctionId: bigint,
  creatorEph: Address,
  creatorAmount: bigint,
  neededAmount: bigint,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "CreateSyndicateListing",
    types: {
      CreateSyndicateListing: [
        { name: "auctionId", type: "uint256" },
        { name: "creatorEph", type: "address" },
        { name: "creatorAmount", type: "uint128" },
        { name: "neededAmount", type: "uint128" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { auctionId, creatorEph, creatorAmount, neededAmount, nonce },
  });
}

export async function signJoinSyndicate(
  pk: Hex,
  syndicateId: bigint,
  partnerEph: Address,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "JoinSyndicate",
    types: {
      JoinSyndicate: [
        { name: "syndicateId", type: "uint256" },
        { name: "partnerEph", type: "address" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { syndicateId, partnerEph, nonce },
  });
}

export async function signTopUpSyndicate(
  pk: Hex,
  syndicateId: bigint,
  signerEph: Address,
  addAmount: bigint,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "TopUpSyndicate",
    types: {
      TopUpSyndicate: [
        { name: "syndicateId", type: "uint256" },
        { name: "signerEph", type: "address" },
        { name: "addAmount", type: "uint128" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { syndicateId, signerEph, addAmount, nonce },
  });
}

export async function signPlaceSyndicateBid(
  pk: Hex,
  syndicateId: bigint,
  bidAmount: bigint,
  signerEph: Address,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "PlaceSyndicateBid",
    types: {
      PlaceSyndicateBid: [
        { name: "syndicateId", type: "uint256" },
        { name: "bidAmount", type: "uint256" },
        { name: "signerEph", type: "address" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { syndicateId, bidAmount, signerEph, nonce },
  });
}

export async function signRevealSyndicate(
  pk: Hex,
  syndicateId: bigint,
  signerEph: Address,
  revealAddr: Address,
  contactNote: string,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "RevealAndClaimSyndicateWin",
    types: {
      RevealAndClaimSyndicateWin: [
        { name: "syndicateId", type: "uint256" },
        { name: "signerEph", type: "address" },
        { name: "revealAddr", type: "address" },
        { name: "contactNote", type: "string" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { syndicateId, signerEph, revealAddr, contactNote, nonce },
  });
}

export async function signWithdrawSyndicateShare(
  pk: Hex,
  syndicateId: bigint,
  signerEph: Address,
  recipient: Address,
  nonce: bigint,
): Promise<Hex> {
  const account = privateKeyToAccount(pk);
  return account.signTypedData({
    domain: getEip712Domain(),
    primaryType: "WithdrawSyndicateShare",
    types: {
      WithdrawSyndicateShare: [
        { name: "syndicateId", type: "uint256" },
        { name: "signerEph", type: "address" },
        { name: "recipient", type: "address" },
        { name: "nonce", type: "uint256" },
      ],
    },
    message: { syndicateId, signerEph, recipient, nonce },
  });
}

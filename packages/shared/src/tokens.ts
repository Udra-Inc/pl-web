import type { Address } from "viem";
import { ccipBnmAddress, usdcAddress, wethAddress } from "./generated";
import { HUB_CHAIN_ID, SPOKE_CHAIN_ID } from "./contracts";
import { formatToken, shortAddress } from "./format";
import { NATIVE_ETH } from "./policy";

export type Token = { symbol: string; address: Address; decimals: number };

const ETH_DECIMALS = 18;
const USDC_DECIMALS = 6;

/** The tokens the engine prices on the hub (D14, D40). ETH is native: `address(0)`. */
export const TOKENS: readonly Token[] = [
  { symbol: "ETH", address: NATIVE_ETH, decimals: ETH_DECIMALS },
  { symbol: "WETH", address: wethAddress[HUB_CHAIN_ID], decimals: ETH_DECIMALS },
  { symbol: "USDC", address: usdcAddress[HUB_CHAIN_ID], decimals: USDC_DECIMALS },
  { symbol: "CCIP-BnM", address: ccipBnmAddress[HUB_CHAIN_ID], decimals: ETH_DECIMALS },
];

export function tokenByAddress(address: Address): Token | undefined {
  return TOKENS.find((t) => t.address.toLowerCase() === address.toLowerCase());
}

/** "1,234.5 USDC"; a token we don't know has no decimals to go by, so its raw units. */
export function formatMoney(amount: bigint, token: Address): string {
  const known = tokenByAddress(token);
  return known ? `${formatToken(amount, known.decimals)} ${known.symbol}` : `${amount} units of ${shortAddress(token)}`;
}

/** Tokens the CCIP lane carries (C06): the same token has another address on Base. */
const SPOKE_ADDRESSES: Record<string, Address> = {
  USDC: usdcAddress[SPOKE_CHAIN_ID],
  "CCIP-BnM": ccipBnmAddress[SPOKE_CHAIN_ID],
};

/** A hub token as it exists on Base; undefined if the lane doesn't carry it (WETH, ETH). */
export function spokeToken(hubToken: Token | undefined): Token | undefined {
  const address = hubToken && SPOKE_ADDRESSES[hubToken.symbol];
  return address ? { ...hubToken, address } : undefined;
}

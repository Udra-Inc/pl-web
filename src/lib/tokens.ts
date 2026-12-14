import type { Address } from "viem";
import { ccipBnmAddress, usdcAddress, wethAddress } from "@/contracts/generated";
import { HUB_CHAIN_ID } from "@/lib/contracts";
import { NATIVE_ETH } from "@/lib/policy";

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

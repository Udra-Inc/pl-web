import { zeroAddress } from "viem";
import { baseSepolia, foundry, sepolia } from "viem/chains";
import { policyEngineAbi, policyEngineAddress } from "./generated";
import { HUB_SELECTOR, SPOKE_SELECTOR } from "./policy";

/**
 * The hub chain the app reads: Sepolia (D2), or a local Anvil running the same deploy script (W4: local spin-up and the
 * Playwright test). Built in at build time: `NEXT_PUBLIC_HUB_CHAIN=anvil`.
 */
export const HUB_CHAIN: "sepolia" | "anvil" = process.env.NEXT_PUBLIC_HUB_CHAIN === "anvil" ? "anvil" : "sepolia";
export const HUB_CHAIN_ID = HUB_CHAIN === "anvil" ? foundry.id : sepolia.id;

/** The spoke chain payers can pay from (C54): Base Sepolia. Locally the same Anvil plays both chains (C71). */
export const SPOKE_CHAIN_ID = HUB_CHAIN === "anvil" ? foundry.id : baseSepolia.id;

/** Anvil's default RPC unless NEXT_PUBLIC_ANVIL_RPC_URL says otherwise. */
export const ANVIL_RPC_URL = process.env.NEXT_PUBLIC_ANVIL_RPC_URL || "http://127.0.0.1:8545";

/** Etherscan page of a transaction; none for a local chain. */
export function explorerTx(hash: string): string | undefined {
  return HUB_CHAIN === "sepolia" ? `https://sepolia.etherscan.io/tx/${hash}` : undefined;
}

/** Basescan page of a transaction on the spoke; none for a local chain. */
export function spokeExplorerTx(hash: string): string | undefined {
  return HUB_CHAIN === "sepolia" ? `https://sepolia.basescan.org/tx/${hash}` : undefined;
}

/** Where to follow a CCIP message between the chains; none for a local chain. */
export function ccipMessage(messageId: string): string | undefined {
  return HUB_CHAIN === "sepolia" ? `https://ccip.chain.link/msg/${messageId}` : undefined;
}

/** Explorer page of an address on the chain with this CCIP selector; none for a local chain, another chain or the zero address. */
export function explorerAddress(address: string, chainSelector: bigint): string | undefined {
  if (HUB_CHAIN !== "sepolia" || address.toLowerCase() === zeroAddress) return undefined;
  if (chainSelector === HUB_SELECTOR) return `https://sepolia.etherscan.io/address/${address}`;
  if (chainSelector === SPOKE_SELECTOR) return `https://sepolia.basescan.org/address/${address}`;
  return undefined;
}

/** Spread into a read: `{ ...ENGINE, functionName: "hardCapUsd" }`. The engine proxy at the engine's ABI. */
export const ENGINE = { address: policyEngineAddress[HUB_CHAIN_ID], abi: policyEngineAbi, chainId: HUB_CHAIN_ID } as const;

/** How often the dashboard re-reads the chain: about one Sepolia block. */
export const REFRESH_MS = 12_000;

/**
 * Which RPC the reads go to, for error messages: the host only, never the full URL (it can carry an API key).
 * Without NEXT_PUBLIC_SEPOLIA_RPC_URL, wagmi uses the chain's default public RPC.
 */
export const RPC_LABEL = HUB_CHAIN === "anvil" ? rpcHost(ANVIL_RPC_URL) : rpcHost(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL);

export function rpcHost(url: string | undefined): string {
  if (!url) return "the default Sepolia RPC";
  try {
    return new URL(url).host;
  } catch {
    return "the configured RPC";
  }
}

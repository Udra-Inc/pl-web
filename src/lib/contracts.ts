import { foundry, sepolia } from "wagmi/chains";
import { policyEngineAbi, policyEngineAddress } from "@/contracts/generated";

/**
 * The hub chain the app reads: Sepolia (D2), or a local Anvil running the same deploy script (W4: local spin-up and the
 * Playwright test). Built in at build time: `NEXT_PUBLIC_HUB_CHAIN=anvil`.
 */
export const HUB_CHAIN: "sepolia" | "anvil" = process.env.NEXT_PUBLIC_HUB_CHAIN === "anvil" ? "anvil" : "sepolia";
export const HUB_CHAIN_ID = HUB_CHAIN === "anvil" ? foundry.id : sepolia.id;

/** Anvil's default RPC unless NEXT_PUBLIC_ANVIL_RPC_URL says otherwise. */
export const ANVIL_RPC_URL = process.env.NEXT_PUBLIC_ANVIL_RPC_URL || "http://127.0.0.1:8545";

/** Etherscan page of a transaction; none for a local chain. */
export function explorerTx(hash: string): string | undefined {
  return HUB_CHAIN === "sepolia" ? `https://sepolia.etherscan.io/tx/${hash}` : undefined;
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

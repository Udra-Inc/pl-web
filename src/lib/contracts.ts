import { sepolia } from "wagmi/chains";
import { policyEngineAbi, policyEngineAddress } from "@/contracts/generated";

/** The hub chain the app reads (Sepolia, D2). */
export const HUB_CHAIN_ID = sepolia.id;

/** Spread into a read: `{ ...ENGINE, functionName: "hardCapUsd" }`. The engine proxy at the engine's ABI. */
export const ENGINE = { address: policyEngineAddress[HUB_CHAIN_ID], abi: policyEngineAbi, chainId: HUB_CHAIN_ID } as const;

/** How often the dashboard re-reads the chain: about one Sepolia block. */
export const REFRESH_MS = 12_000;

/**
 * Which RPC the reads go to, for error messages: the host only, never the full URL (it can carry an API key).
 * Without NEXT_PUBLIC_SEPOLIA_RPC_URL, wagmi uses the chain's default public RPC.
 */
export const RPC_LABEL = rpcHost(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL);

export function rpcHost(url: string | undefined): string {
  if (!url) return "the default Sepolia RPC";
  try {
    return new URL(url).host;
  } catch {
    return "the configured RPC";
  }
}

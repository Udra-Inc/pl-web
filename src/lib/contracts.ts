import { sepolia } from "wagmi/chains";
import { policyEngineAbi, policyEngineAddress } from "@/contracts/generated";

/** The hub chain the app reads (Sepolia, D2). */
export const HUB_CHAIN_ID = sepolia.id;

/** Spread into a read: `{ ...ENGINE, functionName: "hardCapUsd" }`. The engine proxy at the engine's ABI. */
export const ENGINE = { address: policyEngineAddress[HUB_CHAIN_ID], abi: policyEngineAbi, chainId: HUB_CHAIN_ID } as const;

/** How often the dashboard re-reads the chain: about one Sepolia block. */
export const REFRESH_MS = 12_000;

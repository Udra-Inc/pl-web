"use client";

import type { Hex } from "viem";
import { useReadContract } from "wagmi";

import { HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { paymentModuleAbi, paymentModuleAddress } from "@tpl/shared/generated";

const ZERO_ID: Hex = `0x${"0".repeat(64)}`;

/**
 * The module's own record of a proposal (status, intent, deadline), re-read about every block so a proposal executed
 * or cancelled in another tab stops the buttons here too (W3a). The panels also re-read it right before asking the
 * wallet, so a stale copy never decides.
 */
export function useStoredProposal(proposalId: Hex | undefined) {
  return useReadContract({
    address: paymentModuleAddress[HUB_CHAIN_ID],
    abi: paymentModuleAbi,
    chainId: HUB_CHAIN_ID,
    functionName: "getProposal",
    args: [proposalId ?? ZERO_ID],
    query: { enabled: Boolean(proposalId), refetchInterval: REFRESH_MS },
  });
}

/** Seconds, like `block.timestamp` (the module compares deadlines with the chain's clock). */
export function nowSeconds(): bigint {
  return BigInt(Math.floor(Date.now() / 1000));
}

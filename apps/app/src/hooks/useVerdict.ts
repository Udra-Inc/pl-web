"use client";

import type { Address, Hex } from "viem";
import { useReadContract } from "wagmi";

import type { Call } from "@/lib/proposal";
import { ENGINE, HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { treasurySafeAddress } from "@tpl/shared/generated";

/**
 * What the engine would decide for these calls right now (`evaluate`, a free read), for the given role and
 * initiator. The PaymentModule asks the same question again inside `execute` (D41), so this is a preview, not a
 * promise: a price move or a spent budget can change it before execution.
 */
export function useVerdict(calls: Call[] | undefined, role: Hex, initiator: Address | undefined) {
  const enabled = Boolean(calls && calls.length > 0 && initiator);
  return useReadContract({
    ...ENGINE,
    functionName: "evaluate",
    args: [
      {
        safe: treasurySafeAddress[HUB_CHAIN_ID],
        initiatorRole: role,
        initiator: initiator ?? "0x0000000000000000000000000000000000000000",
        chainId: BigInt(HUB_CHAIN_ID),
        calls: calls ?? [],
      },
    ],
    query: { enabled, refetchInterval: REFRESH_MS },
  });
}

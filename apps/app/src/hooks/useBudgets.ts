"use client";

import { useBlock, useReadContract, useReadContracts } from "wagmi";

import { availableAt, type Bucket } from "@/lib/bucket";
import { ENGINE, HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { roleId } from "@tpl/shared/format";
import { treasurySafeAddress, usdcAbi, usdcAddress } from "@tpl/shared/generated";

export type Budget = { left: bigint; capacity: bigint };

/**
 * What can still be spent (token buckets, C13): by each paying role, and by everyone together. "Now" is the latest
 * block's timestamp, the same clock the engine uses (W2).
 */
export function useBudgets() {
  const block = useBlock({ chainId: HUB_CHAIN_ID, query: { refetchInterval: REFRESH_MS } });
  const { data, error } = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      { ...ENGINE, functionName: "bucket", args: [roleId("OPERATOR")] },
      { ...ENGINE, functionName: "bucket", args: [roleId("AGENT")] },
      { ...ENGINE, functionName: "bucket", args: [roleId("GLOBAL")] },
    ],
  });
  const now = block.data?.timestamp;
  const read = (bucket: Bucket): Budget => ({ left: availableAt(bucket, now!), capacity: bucket.capacityUsd });
  const budgets = data && now !== undefined ? { operator: read(data[0]), agent: read(data[1]), everyone: read(data[2]) } : undefined;
  return { budgets, error: error ?? block.error };
}

const SAFE_USDC = { address: usdcAddress[HUB_CHAIN_ID], abi: usdcAbi, chainId: HUB_CHAIN_ID } as const;

export function useSafeUsdc() {
  return useReadContract({
    ...SAFE_USDC,
    functionName: "balanceOf",
    args: [treasurySafeAddress[HUB_CHAIN_ID]],
    query: { refetchInterval: REFRESH_MS },
  });
}

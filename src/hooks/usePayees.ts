"use client";

import { useQuery } from "@tanstack/react-query";
import { useBlock, usePublicClient } from "wagmi";
import { deployBlock, policyEngineAbi, policyEngineAddress } from "@/contracts/generated";
import { HUB_CHAIN_ID, REFRESH_MS } from "@/lib/contracts";
import { blockRanges, byChainOrder } from "@/lib/logs";
import { currentPayees, type PayeeEvent } from "@/lib/payees";

const PAYEE_REFRESH_MS = 60_000; // payees change rarely (time-locked); events cost more to read than a call

/**
 * The engine's payees, rebuilt from PayeeAdded / PayeeRemoved events since the deploy block (W2), plus the latest
 * block (its timestamp is "now" for the activation check, the clock the engine uses).
 */
export function usePayees() {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const block = useBlock({ chainId: HUB_CHAIN_ID, query: { refetchInterval: REFRESH_MS } });
  const latest = block.data?.number;

  const payees = useQuery({
    queryKey: ["payees", HUB_CHAIN_ID, policyEngineAddress[HUB_CHAIN_ID]],
    enabled: Boolean(client) && latest !== undefined,
    refetchInterval: PAYEE_REFRESH_MS,
    queryFn: async () => {
      if (!client || latest === undefined) return [];
      const events: (PayeeEvent & { blockNumber: bigint; logIndex: number })[] = [];
      for (const [fromBlock, toBlock] of blockRanges(deployBlock[HUB_CHAIN_ID], latest)) {
        const range = { address: policyEngineAddress[HUB_CHAIN_ID], abi: policyEngineAbi, fromBlock, toBlock, strict: true } as const;
        const added = await client.getContractEvents({ ...range, eventName: "PayeeAdded" });
        const removed = await client.getContractEvents({ ...range, eventName: "PayeeRemoved" });
        for (const log of added) {
          events.push({ kind: "added", ...log.args, blockNumber: log.blockNumber, logIndex: log.logIndex });
        }
        for (const log of removed) {
          events.push({ kind: "removed", ...log.args, blockNumber: log.blockNumber, logIndex: log.logIndex });
        }
      }
      return currentPayees(events.sort(byChainOrder));
    },
  });

  return { payees, block };
}

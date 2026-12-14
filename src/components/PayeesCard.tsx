"use client";

import { useQuery } from "@tanstack/react-query";
import { useBlock, usePublicClient } from "wagmi";
import { Card } from "@/components/Card";
import { deployBlock, policyEngineAbi, policyEngineAddress } from "@/contracts/generated";
import { HUB_CHAIN_ID, REFRESH_MS } from "@/lib/contracts";
import { shortAddress } from "@/lib/format";
import { blockRanges, byChainOrder } from "@/lib/logs";
import { currentPayees, isActive, type PayeeEvent } from "@/lib/payees";
import { chainName } from "@/lib/policy";

const ZERO_LABEL = `0x${"0".repeat(64)}`;
const PAYEE_REFRESH_MS = 60_000; // payees change rarely (time-locked); events cost more to read than a call

/**
 * Who the treasury may pay, rebuilt from the engine's PayeeAdded / PayeeRemoved events since the deploy block
 * (the engine keeps a mapping, not a list). A payee is pending until its activation delay passes (W2).
 */
export function PayeesCard() {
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

  const now = block.data?.timestamp;
  return (
    <Card
      title="Payees"
      note="from engine events"
      isPending={payees.isPending || block.isPending}
      error={payees.error ?? block.error}
    >
      {payees.data && now !== undefined && payees.data.length === 0 && (
        <p className="text-sm opacity-70">No payees yet.</p>
      )}
      {payees.data && now !== undefined && payees.data.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-left opacity-70">
            <tr>
              <th className="py-1 font-normal">Payee</th>
              <th className="py-1 font-normal">Chain</th>
              <th className="py-1 font-normal">Status</th>
              <th className="py-1 font-normal">Label</th>
            </tr>
          </thead>
          <tbody>
            {payees.data.map((row) => (
              <tr key={`${row.chainSelector}:${row.payee}`} className="border-t border-black/5 dark:border-white/10">
                <td className="py-2 font-mono">{shortAddress(row.payee)}</td>
                <td className="py-2">{chainName(row.chainSelector)}</td>
                <td className="py-2">{isActive(row, now) ? "active" : "pending"}</td>
                <td className="py-2 font-mono opacity-70">
                  {row.labelHash === ZERO_LABEL ? "none" : shortAddress(row.labelHash)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

"use client";

import { useBlock, useReadContracts } from "wagmi";
import { Card } from "@/components/Card";
import { availableAt, availableBps, refillPerDay } from "@/lib/bucket";
import { ENGINE, HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { formatUsd18, roleId } from "@tpl/shared/format";

const BPS_PER_PERCENT = 100;

/**
 * Spending budgets (token buckets, C13): the global one every payment draws from, and one per paying role.
 * "Now" is the latest block's timestamp, the same clock the engine uses (W2).
 */
export function BudgetsCard() {
  const block = useBlock({ chainId: HUB_CHAIN_ID, query: { refetchInterval: REFRESH_MS } });
  const { data, error, isPending } = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      { ...ENGINE, functionName: "bucket", args: [roleId("GLOBAL")] },
      { ...ENGINE, functionName: "bucket", args: [roleId("OPERATOR")] },
      { ...ENGINE, functionName: "bucket", args: [roleId("AGENT")] },
    ],
  });

  const now = block.data?.timestamp;
  const rows = data
    ? [
        { name: "Global (everyone)", bucket: data[0] },
        { name: "OPERATOR", bucket: data[1] },
        { name: "AGENT", bucket: data[2] },
      ]
    : [];

  return (
    <Card
      title="Budgets left"
      note={block.data ? `as of block ${block.data.number}` : undefined}
      isPending={isPending || block.isPending}
      error={error ?? block.error}
    >
      {now !== undefined && (
        <ul className="grid gap-4 text-sm">
          {rows.map(({ name, bucket }) => (
            <li key={name}>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-mono">{name}</span>
                <span>
                  {formatUsd18(availableAt(bucket, now))} of {formatUsd18(bucket.capacityUsd)}
                  <span className="opacity-60"> · refills {formatUsd18(refillPerDay(bucket))} / day</span>
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded bg-black/10 dark:bg-white/15">
                <div
                  className="h-full bg-emerald-600"
                  style={{ width: `${availableBps(bucket, now) / BPS_PER_PERCENT}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

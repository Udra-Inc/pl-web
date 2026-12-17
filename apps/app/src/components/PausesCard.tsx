"use client";

import { useReadContracts } from "wagmi";
import { Card } from "@/components/Card";
import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { roleId } from "@tpl/shared/format";
import { PAUSE_SCOPES } from "@tpl/shared/policy";

/** Pause switches the engine checks: everything, or one role (C19). GUARDIAN pauses, the Safe unpauses (W2). */
export function PausesCard() {
  const { data, error, isPending } = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      // One entry per PAUSE_SCOPES item, same order.
      { ...ENGINE, functionName: "isPaused", args: [roleId(PAUSE_SCOPES[0])] },
      { ...ENGINE, functionName: "isPaused", args: [roleId(PAUSE_SCOPES[1])] },
      { ...ENGINE, functionName: "isPaused", args: [roleId(PAUSE_SCOPES[2])] },
    ],
  });

  return (
    <Card title="Pauses" isPending={isPending} error={error}>
      {data && (
        <ul className="flex flex-wrap gap-3 text-sm">
          {PAUSE_SCOPES.map((scope, i) => (
            <li
              key={scope}
              className={
                data[i]
                  ? "rounded-md bg-red-100 px-3 py-1 text-red-900"
                  : "rounded-md bg-black/5 px-3 py-1 dark:bg-white/10"
              }
            >
              <span className="font-mono">{scope}</span>: {data[i] ? "paused" : "running"}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

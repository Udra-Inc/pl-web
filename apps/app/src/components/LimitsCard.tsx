"use client";

import { useReadContracts } from "wagmi";
import { Quiet } from "@/components/Card";
import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { formatUsd18, roleId } from "@tpl/shared/format";

/** Approval tiers per paying role (`PolicyEngineDecision` step 9) (W2). */
export function LimitsCard() {
  const { data, error, isPending } = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      { ...ENGINE, functionName: "roleLimits", args: [roleId("OPERATOR")] },
      { ...ENGINE, functionName: "roleLimits", args: [roleId("AGENT")] },
    ],
  });

  const rows = data
    ? [
        { role: "Operator", limits: data[0] },
        { role: "Agent", limits: data[1] },
      ]
    : [];

  return (
    <Quiet title="Payment limits" isPending={isPending} error={error}>
      {data && (
        <dl className="rows text-sm">
          {rows.flatMap(({ role, limits }) => [
            <div key={role}>
              <dt>{role} alone</dt>
              <dd>{limits.autoLimitUsd === 0n ? "nothing" : `up to ${formatUsd18(limits.autoLimitUsd)}`}</dd>
            </div>,
            <div key={`${role}-approved`}>
              <dt>
                {role} with {limits.approvalsRequired} approvals
              </dt>
              <dd>up to {formatUsd18(limits.tier2LimitUsd)}</dd>
            </div>,
          ])}
        </dl>
      )}
    </Quiet>
  );
}

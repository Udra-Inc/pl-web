"use client";

import { useReadContracts } from "wagmi";

import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { formatUsd18, roleId } from "@tpl/shared/format";

import { Row, Rows } from "@tpl/ui/molecules/Rows";
import { Quiet } from "@tpl/ui/molecules/Section";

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
        <Rows className="text-sm">
          {rows.flatMap(({ role, limits }) => [
            <Row key={role} label={`${role} alone`}>
              {limits.autoLimitUsd === 0n ? "nothing" : `up to ${formatUsd18(limits.autoLimitUsd)}`}
            </Row>,
            <Row key={`${role}-approved`} label={`${role} with ${limits.approvalsRequired} approvals`}>
              up to {formatUsd18(limits.tier2LimitUsd)}
            </Row>,
          ])}
        </Rows>
      )}
    </Quiet>
  );
}

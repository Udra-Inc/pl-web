"use client";

import { useReadContracts } from "wagmi";
import { Card } from "@/components/Card";
import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { formatUsd18, roleId } from "@tpl/shared/format";

/** Approval tiers per paying role (`PolicyEngineDecision` step 9) and the hard cap for everyone (W2). */
export function LimitsCard() {
  const { data, error, isPending } = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      { ...ENGINE, functionName: "hardCapUsd" },
      { ...ENGINE, functionName: "roleLimits", args: [roleId("OPERATOR")] },
      { ...ENGINE, functionName: "roleLimits", args: [roleId("AGENT")] },
    ],
  });

  const rows = data
    ? [
        { role: "OPERATOR", limits: data[1] },
        { role: "AGENT", limits: data[2] },
      ]
    : [];

  return (
    <Card title="Limits per payment" isPending={isPending} error={error}>
      {data && (
        <>
          <table className="w-full text-sm">
            <thead className="text-left opacity-70">
              <tr>
                <th className="py-1 font-normal">Role</th>
                <th className="py-1 font-normal">Pays alone up to</th>
                <th className="py-1 font-normal">With approvals up to</th>
                <th className="py-1 font-normal">Approvals needed</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ role, limits }) => (
                <tr key={role} className="border-t border-black/5 dark:border-white/10">
                  <td className="py-2 font-mono">{role}</td>
                  <td className="py-2">{formatUsd18(limits.autoLimitUsd)}</td>
                  <td className="py-2">{formatUsd18(limits.tier2LimitUsd)}</td>
                  <td className="py-2">{limits.approvalsRequired}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-sm opacity-80">
            Above a role&apos;s approval limit the engine denies the payment: only the Safe owners can pay it, and
            never more than the hard cap of <strong>{formatUsd18(data[0])}</strong>.
          </p>
        </>
      )}
    </Card>
  );
}

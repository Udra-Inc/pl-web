"use client";

import { Card } from "@/components/Card";
import { usePayees } from "@/hooks/usePayees";
import { shortAddress } from "@tpl/shared/format";
import { isActive } from "@/lib/payees";
import { chainName } from "@tpl/shared/policy";

const ZERO_LABEL = `0x${"0".repeat(64)}`;

/**
 * Who the treasury may pay, rebuilt from the engine's PayeeAdded / PayeeRemoved events since the deploy block
 * (the engine keeps a mapping, not a list). A payee is pending until its activation delay passes (W2).
 */
export function PayeesCard() {
  const { payees, block, scanProgress } = usePayees();

  const now = block.data?.timestamp;
  return (
    <Card
      title="Payees"
      note="from engine events"
      isPending={(payees.isPending || block.isPending) && !scanProgress} // while scanning, show how far it got
      error={payees.error ?? block.error}
    >
      {scanProgress && scanProgress.total > 1 && (
        <p className="mb-2 text-xs opacity-60">
          Reading payee history: {scanProgress.done} of {scanProgress.total} block ranges…
        </p>
      )}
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

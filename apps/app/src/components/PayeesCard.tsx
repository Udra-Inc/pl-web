"use client";

import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Quiet } from "@/components/Card";
import { usePayees } from "@/hooks/usePayees";
import { isActive } from "@/lib/payees";
import { chainName } from "@tpl/shared/policy";

/**
 * Who the treasury may pay, rebuilt from the engine's PayeeAdded / PayeeRemoved events since the deploy block
 * (the engine keeps a mapping, not a list). A payee is pending until its activation delay passes (W2).
 */
export function PayeesCard() {
  const { payees, block, scanProgress } = usePayees();

  const now = block.data?.timestamp;
  return (
    <Quiet
      title="Approved payees"
      isPending={(payees.isPending || block.isPending) && !scanProgress} // while scanning, show how far it got
      error={payees.error ?? block.error}
    >
      {scanProgress && scanProgress.total > 1 && (
        <p className="text-xs text-muted-foreground">
          Reading payee history: {scanProgress.done} of {scanProgress.total} block ranges…
        </p>
      )}
      {payees.data && now !== undefined && payees.data.length === 0 && <p className="text-sm text-muted-foreground">No payees yet.</p>}
      {payees.data && now !== undefined && payees.data.length > 0 && (
        <dl className="rows text-sm">
          {payees.data.map((row) => (
            <div key={`${row.chainSelector}:${row.payee}`}>
              <dt title={row.payee}>
                <AddressLink address={row.payee} chain={row.chainSelector} />
              </dt>
              <dd>
                {chainName(row.chainSelector)}, {isActive(row, now) ? "active" : <span className="text-warning">pending</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Quiet>
  );
}

"use client";

import { usePayees } from "@/hooks/usePayees";

import { isActive } from "@/lib/payees";
import { chainName } from "@tpl/shared/policy";

import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Row, Rows } from "@tpl/ui/molecules/Rows";
import { Quiet } from "@tpl/ui/molecules/Section";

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
        <Rows className="text-sm">
          {payees.data.map((row) => (
            <Row key={`${row.chainSelector}:${row.payee}`} label={<AddressLink address={row.payee} chain={row.chainSelector} />} title={row.payee}>
              {chainName(row.chainSelector)}, {isActive(row, now) ? "active" : <span className="text-warning">pending</span>}
            </Row>
          ))}
        </Rows>
      )}
    </Quiet>
  );
}

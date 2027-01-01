"use client";

import { useConnection } from "wagmi";

import { useMyRefunds } from "@/hooks/useMyRefunds";

import { HUB_SELECTOR } from "@/lib/hub";
import { refundMessage, refundStatus } from "@/lib/refunds";
import { formatMoney } from "@tpl/shared/tokens";

import { ClaimRefund } from "@/components/refunds/ClaimRefund";
import { ConnectButton } from "@/components/shell/ConnectButton";
import { ErrorText } from "@tpl/ui/atoms";
import { CatPanel } from "@tpl/ui/molecules/SplitPanel";

/** `/refunds` (W10): the connected wallet's payments the treasury rejected, and the button to take each one back. */
export function Refunds() {
  const { address } = useConnection();
  const { refunds, error, refresh } = useMyRefunds(address);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Your refunds</h1>
        <ConnectButton />
      </div>
      <p className="text-sm text-muted-foreground">
        When the treasury&apos;s approvers reject a payment, the money stays in the escrow for you: you take it back here.
      </p>
      {!address && <p className="text-sm">Connect the wallet you paid from.</p>}
      {error && <ErrorText className="text-sm">Couldn&apos;t read the escrow. Try again in a moment.</ErrorText>}
      {address && !error && refunds === undefined && <p className="text-sm text-muted-foreground">Reading the escrow…</p>}
      {refunds?.length === 0 && (
        <CatPanel className="p-8">
          <p>No refunds for this wallet.</p>
        </CatPanel>
      )}
      <ul className="grid gap-3 empty:hidden">
        {refunds?.map((entry) => {
          const status = refundStatus(entry, HUB_SELECTOR);
          return (
            <li key={entry.id.toString()} className="grid gap-2 row-item text-sm" data-testid={`refund-${entry.id}`}>
              <span className="font-medium">
                {formatMoney(entry.amount, entry.token)}
                {entry.invoiceId !== 0n && <> paid for invoice #{entry.invoiceId.toString()}</>}
              </span>
              <span className={status.kind === "frozen" ? "text-warning" : "text-muted-foreground"}>{refundMessage(entry, status)}</span>
              <ClaimRefund entry={entry} onClaimed={refresh} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

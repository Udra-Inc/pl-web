"use client";

import { useConnection } from "wagmi";
import { Cat } from "@tpl/ui/atoms/Cat";
import { ClaimRefund } from "@/components/ClaimRefund";
import { ConnectButton } from "@/components/ConnectButton";
import { useMyRefunds } from "@/hooks/useMyRefunds";
import { HUB_SELECTOR } from "@/lib/hub";
import { refundMessage, refundStatus } from "@/lib/refunds";
import { formatToken } from "@tpl/shared/format";
import { tokenByAddress } from "@tpl/shared/tokens";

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
      {error && <p className="text-sm text-destructive">Couldn&apos;t read the escrow. Try again in a moment.</p>}
      {address && !error && refunds === undefined && <p className="text-sm text-muted-foreground">Reading the escrow…</p>}
      {refunds?.length === 0 && (
        <section className="panel with-cat relative p-8">
          <Cat />
          <p>No refunds for this wallet.</p>
        </section>
      )}
      <ul className="grid gap-3 empty:hidden">
        {refunds?.map((entry) => {
          const token = tokenByAddress(entry.token);
          const status = refundStatus(entry, HUB_SELECTOR);
          return (
            <li key={entry.id.toString()} className="grid gap-2 row-item text-sm" data-testid={`refund-${entry.id}`}>
              <span className="font-medium">
                {token ? `${formatToken(entry.amount, token.decimals)} ${token.symbol}` : `${entry.amount} units`}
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

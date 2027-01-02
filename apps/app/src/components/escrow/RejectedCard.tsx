"use client";

import { useState } from "react";
import type { Hex } from "viem";

import { refundableToSpoke, stateName } from "@/lib/escrowDecisions";
import { ccipMessage } from "@tpl/shared/contracts";
import { type Entry, reasonText } from "@tpl/shared/invoices";
import { chainName, HUB_SELECTOR } from "@tpl/shared/policy";
import { formatMoney } from "@tpl/shared/tokens";

import { RefundToBase } from "@/components/escrow/RefundToBase";
import { ExternalLink, Result } from "@tpl/ui/atoms";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Quiet } from "@tpl/ui/molecules/Section";

/**
 * REJECTED payments. Paid on this chain: the payer claims them on the pay app (W10). Paid from Base: anyone sends them
 * back from here over CCIP (W11b); the money can only go to the recorded payer.
 */
export function RejectedCard({ entries, onRefunded }: { entries: Entry[]; onRefunded: () => void }) {
  const [sent, setSent] = useState<{ entryId: bigint; messageId: Hex | undefined } | null>(null);
  const rejected = entries.filter((entry) => stateName(entry) === "REJECTED").sort((a, b) => (a.id < b.id ? -1 : 1));
  return (
    <Quiet title="Going back to the payer">
      <div className="grid gap-2 text-sm">
        {rejected.length === 0 ? (
          <p className="text-muted-foreground">No rejected payments waiting.</p>
        ) : (
          <ul className="grid gap-2">
            {rejected.map((entry) => (
              <li key={entry.id.toString()} data-testid={`rejected-${entry.id}`}>
                Payment #{entry.id.toString()}: {formatMoney(entry.amount, entry.token)} to{" "}
                <AddressLink address={entry.payer} chain={entry.sourceChain} /> ({reasonText(entry.reason) || "no reason"})
                {entry.sourceChain !== HUB_SELECTOR && ` on ${chainName(entry.sourceChain)}`}
                {entry.frozen && " · frozen"}
                {refundableToSpoke(entry) && (
                  <RefundToBase
                    entry={entry}
                    onSent={(messageId) => {
                      setSent({ entryId: entry.id, messageId });
                      onRefunded();
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {sent && (
          <Result data-testid="refund-sent">
            Payment #{sent.entryId.toString()} is on its way back to its payer.{" "}
            {sent.messageId && <ExternalLink href={ccipMessage(sent.messageId)}>Follow it</ExternalLink>}
          </Result>
        )}
        <p className="text-muted-foreground">
          Money paid on Sepolia: the payer takes it back on the pay app&apos;s Refunds page. Money paid from Base: send it back from here.
        </p>
      </div>
    </Quiet>
  );
}

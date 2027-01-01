"use client";

import { type Address, zeroAddress } from "viem";

import type { StoredDecision } from "@/lib/api";
import { type Roles, stateName } from "@/lib/escrowDecisions";
import { formatToken, shortAddress } from "@tpl/shared/format";
import { type Entry, reasonText } from "@tpl/shared/invoices";
import { chainName } from "@tpl/shared/policy";
import { tokenByAddress } from "@tpl/shared/tokens";

import { SignDecision } from "@/components/escrow/SignDecision";
import { SubmitDecision } from "@/components/escrow/SubmitDecision";
import { Amount, ErrorText, Tag } from "@tpl/ui/atoms";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Paws } from "@tpl/ui/molecules/Paws";
import { Half, SplitPanel } from "@tpl/ui/molecules/SplitPanel";

/** Why the Escrow held a payment (`EscrowReasons.sol`), in plain words. Its code is shown next to the amount. */
const HELD_BECAUSE: Record<string, string> = {
  INVOICE_CANCELLED: "Paid after the invoice was cancelled",
  INVOICE_EXPIRED: "Paid after the due date",
  INVOICE_UNKNOWN: "Paid for an unknown invoice",
  OVERPAID: "More than the invoice asked for",
  PAYER_NOT_ALLOWED: "Paid from a wallet that isn't allowed",
  SANCTIONED: "The payer is on the sanctions list",
  SANCTIONS_CHECK_FAILED: "The sanctions check didn't answer",
  VERDICT_TIMEOUT: "The compliance check took too long",
  WRONG_TOKEN: "Paid in the wrong token",
};

/** One held payment: the money and where it came from on the left, why it waits and the two approvers on the right. */
export function HeldPayment({
  entry,
  issuer,
  decisions,
  account,
  roles,
  now,
  onChanged,
}: {
  entry: Entry;
  issuer: Address | undefined;
  decisions: StoredDecision[];
  account: Address | undefined;
  roles: Roles | undefined;
  now: bigint;
  onChanged: () => void;
}) {
  const token = tokenByAddress(entry.token);
  const why = reasonText(entry.reason);
  const decided = decisions.length > 0 ? 1 : 0;
  return (
    <SplitPanel awake data-testid={`payment-${entry.id}`}>
      <Half className="text-sm">
        <h2 className="text-base text-muted-foreground">
          Payment #{entry.id.toString()}
          {entry.invoiceId !== 0n && ` for invoice #${entry.invoiceId}`}
        </h2>
        <Amount
          value={token ? formatToken(entry.amount, token.decimals) : entry.amount.toString()}
          unit={token?.symbol ?? shortAddress(entry.token)}
        />
        <p className="grid gap-1.5 leading-relaxed">
          <span className="text-muted-foreground">From, on {chainName(entry.sourceChain)}</span>
          <span className="text-[0.8125rem] break-all">
            {entry.payer === zeroAddress ? "unknown" : <AddressLink address={entry.payer} chain={entry.sourceChain} full />}
          </span>
        </p>
        {issuer && (
          <p className="text-muted-foreground">
            {issuer === zeroAddress ? (
              "Unknown invoice: there is no such number."
            ) : (
              <>
                The invoice was issued by <AddressLink address={issuer} />.
              </>
            )}
          </p>
        )}
        <Tag tone="warn">
          {stateName(entry)}
          {why && `: ${why}`}
        </Tag>
      </Half>
      <Half className="text-sm">
        <div className="grid gap-4 lg:pt-6">
          <p className="text-2xl leading-snug font-semibold">{HELD_BECAUSE[why] ?? "A person has to look at this"}</p>
          <p className="leading-relaxed text-muted-foreground">Two approvers decide: one signs, another submits.</p>
          <Paws signed={decided} needed={2} />
        </div>
        {entry.frozen && <ErrorText>Frozen: nothing may move this payment until the treasury unfreezes it.</ErrorText>}
        {decisions.map((stored) => (
          <SubmitDecision
            key={stored.digest}
            stored={stored}
            entry={entry}
            issuer={issuer}
            account={account}
            roles={roles}
            now={now}
            onSubmitted={onChanged}
          />
        ))}
        {!entry.frozen && <SignDecision entry={entry} issuer={issuer} account={account} roles={roles} now={now} onShared={onChanged} />}
      </Half>
    </SplitPanel>
  );
}

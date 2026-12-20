import type { Address } from "viem";
import { reasonText, type Entry } from "@tpl/shared/invoices";
import { chainName } from "@tpl/shared/policy";

/**
 * Refunds on the pay app (W10). Money the approvers rejected (or the part of a payment above the invoice amount) stays
 * in the Escrow until its payer takes it back with `claimRefund` (pull, never pushed: C45, D60). The Escrow allows it
 * only to the payer, only for a REJECTED payment that isn't frozen, and only on the chain it was paid on; refunds to
 * Base go back over CCIP (C54), not from this page.
 */

const REJECTED = 4;
const REFUNDED = 6;

export type RefundStatus =
  | { kind: "claimable" }
  | { kind: "frozen" }
  | { kind: "cross-chain"; chain: string }
  | { kind: "refunded" }
  | { kind: "not-refundable" };

/** What the connected payer can do about one of their payments. */
export function refundStatus(entry: Entry, hubSelector: bigint): RefundStatus {
  if (entry.state === REFUNDED) return { kind: "refunded" };
  if (entry.state !== REJECTED) return { kind: "not-refundable" };
  if (entry.frozen) return { kind: "frozen" };
  if (entry.sourceChain !== hubSelector) return { kind: "cross-chain", chain: chainName(entry.sourceChain) };
  return { kind: "claimable" };
}

/** One line for the payer. */
export function refundMessage(entry: Entry, status: RefundStatus): string {
  const why = reasonText(entry.reason);
  const rejected = `Rejected${why ? ` (${why})` : ""}`;
  switch (status.kind) {
    case "claimable":
      return `${rejected}: you can take this money back.`;
    case "frozen":
      return `${rejected}, but frozen while the treasury reviews it: it can't be claimed until it is unfrozen.`;
    case "cross-chain":
      return `${rejected}. It was paid from ${status.chain}, so the treasury sends it back there; nothing to claim here.`;
    case "refunded":
      return "Refunded to you.";
    case "not-refundable":
      return "Not a refund.";
  }
}

/** The payer's own payments that are or were refunds, newest first: the `/refunds` list. */
export function myRefunds(entries: Entry[], account: Address): Entry[] {
  const me = account.toLowerCase();
  return entries
    .filter((entry) => entry.payer.toLowerCase() === me && (entry.state === REJECTED || entry.state === REFUNDED))
    .sort((a, b) => (a.id > b.id ? -1 : 1));
}

/** Whether the connected wallet may press "Claim" on this payment (the Escrow's `NotPayer` rule, case-insensitive). */
export function canClaim(entry: Entry, account: Address | undefined, hubSelector: bigint): boolean {
  return account !== undefined && entry.payer.toLowerCase() === account.toLowerCase() && refundStatus(entry, hubSelector).kind === "claimable";
}

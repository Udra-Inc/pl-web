import { formatUnits, parseEventLogs, zeroAddress, type Address, type Log } from "viem";
import { parseAmount } from "@tpl/shared/amount";
import { shortAddress } from "@tpl/shared/format";
import { escrowAbi } from "@tpl/shared/generated";
import { reasonText, type Entry, type Invoice } from "@tpl/shared/invoices";
import { chainName } from "@tpl/shared/policy";
import type { Token } from "@tpl/shared/tokens";

/**
 * The pay page's rules (W8), pure so they are tested without a wallet. The Escrow never rejects a payment outright
 * (D60): money that fails a check is kept and FLAGGED for the treasury's approvers. So this page refuses up front
 * what would only get the payer's money stuck (wrong wallet, overpaying, a cancelled invoice), and warns about what
 * will be held for review (late, open invoice, compliance check).
 */

export function remaining(invoice: Invoice): bigint {
  return invoice.paid >= invoice.amount ? 0n : invoice.amount - invoice.paid;
}

/** Why this invoice can't be paid here at all, whoever is paying; null if it can. */
export function invoiceProblem(invoice: Invoice, hubSelector: bigint, token: Token | undefined): string | null {
  if (invoice.status === 0) return `There is no invoice #${invoice.id}.`;
  if (invoice.status === 2) return "This invoice was cancelled by its issuer.";
  if (remaining(invoice) === 0n) return "This invoice is paid in full.";
  if (invoice.payerChain !== hubSelector) {
    return `This invoice is to be paid from ${chainName(invoice.payerChain)}; paying from there comes later.`;
  }
  if (!token) return "This invoice is in a token this page doesn't support.";
  return null;
}

export type Payer = {
  account: Address | undefined;
  onHubChain: boolean;
  balance: bigint | undefined; // token units; undefined while loading
};

/** The amount the payer typed, in token units, or why it can't be paid (first problem only). Amounts in messages are
 * exact (formatUnits), never rounded: "you hold only 50" must not hide a missing 0.000001. */
export function checkPayment(invoice: Invoice, token: Token, payer: Payer, amountText: string): { ok: true; amount: bigint } | { ok: false; error: string } {
  if (!payer.account) return { ok: false, error: "Connect a wallet to pay." };
  if (!payer.onHubChain) return { ok: false, error: "Switch your wallet to the invoice's chain." };
  if (invoice.payer !== zeroAddress && invoice.payer.toLowerCase() !== payer.account.toLowerCase()) {
    return {
      ok: false,
      error: `This invoice is billed to ${shortAddress(invoice.payer)}. Connect that wallet: money from any other wallet is held for review.`,
    };
  }
  const parsed = parseAmount(amountText, token.decimals);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const left = remaining(invoice);
  if (parsed.value > left) {
    return { ok: false, error: `At most ${formatUnits(left, token.decimals)} ${token.symbol}: that is what is left to pay.` };
  }
  if (payer.balance !== undefined && payer.balance < parsed.value) {
    return { ok: false, error: `Your wallet holds only ${formatUnits(payer.balance, token.decimals)} ${token.symbol}.` };
  }
  return { ok: true, amount: parsed.value };
}

/** What will happen to a payment that goes ahead: it is accepted, but held for a person or a check. */
export function payWarnings(invoice: Invoice, now: bigint): string[] {
  const warnings: string[] = [];
  if (now > invoice.dueDate) {
    warnings.push("This invoice is past its due date: a payment is held for review (FLAGGED) instead of going straight through.");
  }
  if (invoice.payer === zeroAddress) {
    warnings.push("This invoice is open to any payer the treasury has approved; money from other wallets is held for review.");
  }
  if (invoice.needsVerdict) warnings.push("A compliance check runs before the treasury takes the money.");
  return warnings;
}

/** The escrow entries a payment transaction recorded (an overpayment would add a second, REJECTED one). */
export function recordedEntryIds(logs: Log[]): bigint[] {
  return parseEventLogs({ abi: escrowAbi, eventName: "EntryRecorded", logs }).map((log) => log.args.entryId);
}

/** One line a payer can understand, for an escrow entry of theirs. */
export function entryMessage(entry: Pick<Entry, "state" | "reason">): string {
  const why = reasonText(entry.reason);
  switch (entry.state) {
    case 1:
      return "Received: waiting for a compliance check.";
    case 2:
      return "Received and cleared: the treasury can take it.";
    case 3:
      return `Received, but held for review${why ? ` (${why})` : ""}. The treasury's approvers decide; rejected money is refunded.`;
    case 4:
      return `Rejected${why ? ` (${why})` : ""}: the money can be claimed back.`;
    case 5:
      return "Received and settled into the treasury.";
    case 6:
      return "Refunded.";
    default:
      return `State ${entry.state}`;
  }
}

/** The document's secret token from the link's fragment (`#doc=…`); undefined if there is none or it is malformed. */
export function docTokenFromHash(hash: string): string | undefined {
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("doc") ?? "";
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

/** The invoice id in the URL (`/invoice/12`): a positive whole number, or null. */
export function parseInvoiceId(text: string): bigint | null {
  return /^[1-9]\d{0,77}$/.test(text) ? BigInt(text) : null;
}

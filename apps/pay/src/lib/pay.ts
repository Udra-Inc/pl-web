import { formatUnits, parseEventLogs, zeroAddress, type Address, type Log } from "viem";
import { parseAmount } from "@tpl/shared/amount";
import { shortAddress } from "@tpl/shared/format";
import { escrowAbi } from "@tpl/shared/generated";
import { type Entry, type Invoice, reasonText } from "@tpl/shared/invoices";
import { chainName, HUB_SELECTOR, SPOKE_SELECTOR } from "@tpl/shared/policy";
import { spokeToken, type Token, tokenByAddress } from "@tpl/shared/tokens";

/**
 * The pay page's rules (W8), pure so they are tested without a wallet. The Escrow never rejects a payment outright
 * (D60): money that fails a check is kept and FLAGGED for the treasury's approvers. So this page refuses up front
 * what would only get the payer's money stuck (wrong wallet, overpaying, a cancelled invoice), and warns about what
 * will be held for review (late, open invoice, compliance check).
 */

export function remaining(invoice: Invoice): bigint {
  return invoice.paid >= invoice.amount ? 0n : invoice.amount - invoice.paid;
}

/** Where an invoice is paid: on the hub, straight into the Escrow, or from Base through the SpokeGateway (W11b). */
export type Route = "hub" | "spoke";

export function payRoute(invoice: Pick<Invoice, "payerChain">): Route | null {
  if (invoice.payerChain === HUB_SELECTOR) return "hub";
  return invoice.payerChain === SPOKE_SELECTOR ? "spoke" : null;
}

/** The invoice's token on the chain it is paid from: another address on Base, same symbol and decimals. */
export function payToken(invoice: Pick<Invoice, "payerChain" | "token">): Token | undefined {
  const hubToken = tokenByAddress(invoice.token);
  return payRoute(invoice) === "spoke" ? spokeToken(hubToken) : hubToken;
}

/** Why this invoice can't be paid here at all, whoever is paying; null if it can. */
export function invoiceProblem(invoice: Invoice): string | null {
  if (invoice.status === 0) return `There is no invoice #${invoice.id}.`;
  if (invoice.status === 2) return "This invoice was cancelled by its issuer.";
  if (remaining(invoice) === 0n) return "This invoice is paid in full.";
  const route = payRoute(invoice);
  if (route === null) return `This invoice is to be paid from ${chainName(invoice.payerChain)}, which this page doesn't support.`;
  if (!payToken(invoice)) {
    return route === "spoke"
      ? `This invoice's token can't be sent from ${chainName(invoice.payerChain)}. Ask the sender for a new invoice.`
      : "This invoice is in a token this page doesn't support.";
  }
  return null;
}

export type Payer = {
  account: Address | undefined;
  onPayChain: boolean; // the wallet is on the chain this invoice is paid from
  balance: bigint | undefined; // token units on that chain; undefined while loading
  onTheWay?: bigint; // already sent from Base for this invoice, not arrived yet (W11b)
};

/** The amount the payer typed, in token units, or why it can't be paid (first problem only). Amounts in messages are
 * exact (formatUnits), never rounded: "you hold only 50" must not hide a missing 0.000001. */
export function checkPayment(
  invoice: Invoice,
  token: Token,
  payer: Payer,
  amountText: string,
): { ok: true; amount: bigint } | { ok: false; error: string } {
  if (!payer.account) return { ok: false, error: "Connect a wallet to pay." };
  if (!payer.onPayChain) return { ok: false, error: `Switch your wallet to ${chainName(invoice.payerChain)}.` };
  if (invoice.payer !== zeroAddress && invoice.payer.toLowerCase() !== payer.account.toLowerCase()) {
    return {
      ok: false,
      error: `This invoice is billed to ${shortAddress(invoice.payer)}. Connect that wallet: money from any other wallet is held for review.`,
    };
  }
  if (remaining(invoice) === 0n) return { ok: false, error: "This invoice is paid in full." };
  const sent = payer.onTheWay ?? 0n;
  const left = remaining(invoice) - sent;
  if (left <= 0n) return { ok: false, error: "The rest of this invoice is already on its way: don't pay it again." };
  const parsed = parseAmount(amountText, token.decimals);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (parsed.value > left) {
    return {
      ok: false,
      error: `At most ${formatUnits(left, token.decimals)} ${token.symbol}: that is what is left to pay${sent > 0n ? " after what is on its way" : ""}.`,
    };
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
export function entryMessage(entry: Pick<Entry, "state" | "reason"> & Partial<Pick<Entry, "sourceChain">>): string {
  const why = reasonText(entry.reason);
  const otherChain = entry.sourceChain !== undefined && entry.sourceChain !== HUB_SELECTOR ? chainName(entry.sourceChain) : null;
  switch (entry.state) {
    case 1:
      return "Received: waiting for a compliance check.";
    case 2:
      return "Received and cleared: the treasury can take it.";
    case 3:
      return `Received, but held for review${why ? ` (${why})` : ""}. The treasury's approvers decide; rejected money is refunded.`;
    case 4:
      return `Rejected${why ? ` (${why})` : ""}: ${otherChain ? `the treasury sends the money back to ${otherChain}` : "the money can be claimed back"}.`;
    case 5:
      return "Received and settled into the treasury.";
    case 6:
      return otherChain ? `Refunded to ${otherChain}.` : "Refunded.";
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

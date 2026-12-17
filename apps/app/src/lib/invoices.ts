import { getAddress, hexToString, isAddress, keccak256, parseEventLogs, zeroAddress, zeroHash, type Address, type Hex, type Log } from "viem";
import { parseAmount } from "@tpl/shared/amount";
import { invoiceRegistryAbi } from "@tpl/shared/generated";
import { NATIVE_ETH } from "@tpl/shared/policy";
import { TOKENS, type Token } from "@tpl/shared/tokens";

/**
 * Invoices (W7): the pure parts of creating and listing them. The registry holds invoices and the escrow holds the
 * money paid against them (C40–C46); the page reads both by id, newest first, so there is no event scan.
 */

/** The newest invoices and escrow entries the page reads. A testnet demo stays far below; a real one would page. */
export const INVOICE_LIMIT = 50;
export const ENTRY_LIMIT = 200;
/** Larger files take long to hash in the browser; a PDF invoice is far smaller. */
export const MAX_DOC_BYTES = 25 * 1024 * 1024;

/** The escrow takes ERC-20 tokens only, so ETH (`address(0)`) can't be an invoice token. */
export const INVOICE_TOKENS: readonly Token[] = TOKENS.filter((t) => t.address !== NATIVE_ETH);

/** IInvoiceRegistry.InvoiceStatus and IEscrow.EntryState, in contract order. */
export const INVOICE_STATUS = ["NONE", "OPEN", "CANCELLED"] as const;
export const ENTRY_STATES = ["NONE", "AWAITING_VERDICT", "CLEARED", "FLAGGED", "REJECTED", "SETTLED", "REFUNDED", "UNMATCHED"] as const;

export type InvoiceInit = {
  payer: Address;
  payerChain: bigint;
  dueDate: bigint;
  needsVerdict: boolean;
  token: Address;
  amount: bigint;
  docHash: Hex;
};
export type Invoice = InvoiceInit & { id: bigint; issuer: Address; status: number; paid: bigint };
export type Entry = {
  id: bigint;
  invoiceId: bigint;
  payer: Address;
  sourceChain: bigint;
  createdAt: bigint;
  state: number;
  countsToInvoice: boolean;
  frozen: boolean;
  token: Address;
  amount: bigint;
  reason: Hex;
};

export type InvoiceForm = {
  payer: string; // blank: any active payee on the payer's chain (the registry's rule)
  payerChain: string; // CCIP selector, decimal
  dueDate: string; // "YYYY-MM-DD" from <input type="date">
  needsVerdict: boolean;
  tokenIndex: number; // into INVOICE_TOKENS
  amount: string;
  docHash: Hex; // zeroHash: no document
};
export type BuiltInit = { ok: true; init: InvoiceInit } | { ok: false; error: string };

/** End of that day in UTC, in seconds; null if the text isn't a real date. */
export function dueDateSeconds(text: string): bigint | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day, 23, 59, 59);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return BigInt(ms / 1000);
}

/** "YYYY-MM-DD", `days` after `now` (seconds): the form's default due date. */
export function dateInputValue(now: bigint, days: number): string {
  return new Date(Number(now + BigInt(days) * 86_400n) * 1000).toISOString().slice(0, 10);
}

/** The form as the registry's InvoiceInit, or the first thing wrong with it. Mirrors `createInvoice`'s checks. */
export function buildInvoiceInit(form: InvoiceForm, now: bigint): BuiltInit {
  const payerText = form.payer.trim();
  if (payerText !== "" && !isAddress(payerText)) return { ok: false, error: "The payer is not a valid address." };
  const payer = payerText === "" ? zeroAddress : getAddress(payerText);

  const token = INVOICE_TOKENS[form.tokenIndex];
  if (!token) return { ok: false, error: "Choose a token." };
  const amount = parseAmount(form.amount, token.decimals);
  if (!amount.ok) return { ok: false, error: amount.error }; // also refuses 0, like the registry

  const dueDate = dueDateSeconds(form.dueDate);
  if (dueDate === null) return { ok: false, error: "Choose a due date." };
  if (dueDate <= now) return { ok: false, error: "The due date must be in the future." };

  if (!/^\d+$/.test(form.payerChain)) return { ok: false, error: "Choose the payer's chain." };

  return {
    ok: true,
    init: {
      payer,
      payerChain: BigInt(form.payerChain),
      dueDate,
      needsVerdict: form.needsVerdict,
      token: token.address,
      amount: amount.value,
      docHash: form.docHash,
    },
  };
}

/** keccak256 of the document's bytes: the only trace of it on-chain. Anyone holding the file can check it. */
export function documentHash(bytes: Uint8Array): Hex {
  return keccak256(bytes);
}

/** The new invoice's id, from the InvoiceCreated event in the receipt; undefined if it isn't there. */
export function createdInvoiceId(logs: Log[]): bigint | undefined {
  const [created] = parseEventLogs({ abi: invoiceRegistryAbi, eventName: "InvoiceCreated", logs });
  return created?.args.invoiceId;
}

/** Ids `count`, `count - 1`, …, newest first, at most `limit` of them (ids start at 1). */
export function newestIds(count: bigint, limit: number): bigint[] {
  const ids: bigint[] = [];
  for (let id = count; id >= 1n && ids.length < limit; id--) ids.push(id);
  return ids;
}

/** Escrow entries by the invoice they pay, oldest first. Unmatched transfers (invoice 0) are left out. */
export function entriesByInvoice(entries: Entry[]): Map<bigint, Entry[]> {
  const grouped = new Map<bigint, Entry[]>();
  for (const entry of [...entries].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (entry.invoiceId === 0n) continue;
    grouped.set(entry.invoiceId, [...(grouped.get(entry.invoiceId) ?? []), entry]);
  }
  return grouped;
}

/** What the list shows for an invoice. `paid` counts only money that wasn't rejected (C45). */
export function invoiceLabel(invoice: Invoice, now: bigint): string {
  if (invoice.status === 2) return "Cancelled";
  if (invoice.paid >= invoice.amount) return "Paid";
  if (now > invoice.dueDate) return invoice.paid > 0n ? "Overdue, partly paid" : "Overdue";
  return invoice.paid > 0n ? "Partly paid" : "Open";
}

/** The registry's own rule: only the issuer, only while OPEN with nothing paid. */
export function canCancel(invoice: Invoice, account: Address | undefined): boolean {
  return (
    account !== undefined &&
    invoice.issuer.toLowerCase() === account.toLowerCase() &&
    invoice.status === 1 &&
    invoice.paid === 0n
  );
}

export function entryStateName(state: number): string {
  return ENTRY_STATES[state] ?? `state ${state}`;
}

/** An escrow reason (`bytes32` ASCII, e.g. "PAYER_NOT_ALLOWED"); empty for none. */
export function reasonText(reason: Hex): string {
  if (reason === zeroHash) return "";
  try {
    return hexToString(reason, { size: 32 }).replace(/\0+$/, "");
  } catch {
    return reason;
  }
}

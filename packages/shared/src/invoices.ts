import { hexToString, keccak256, zeroHash, type Address, type Hex } from "viem";
import { NATIVE_ETH } from "./policy";
import { TOKENS, type Token } from "./tokens";

/**
 * Invoices and escrow entries as both apps show them (W7, W8): the registry's and the escrow's structs, their state
 * names, the document hash and the display rules. Pure; the reads live in each app.
 */

/** The newest escrow entries the apps read. A testnet demo stays far below; a real one would page. */
export const ENTRY_LIMIT = 200;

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

/** keccak256 of the document's bytes: the only trace of it on-chain. Anyone holding the file can check it. */
export function documentHash(bytes: Uint8Array): Hex {
  return keccak256(bytes);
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

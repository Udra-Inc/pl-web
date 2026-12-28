import { getAddress, isAddress, parseEventLogs, zeroAddress, type Address, type Hex, type Log } from "viem";
import { parseAmount } from "@tpl/shared/amount";
import { invoiceRegistryAbi } from "@tpl/shared/generated";
import { INVOICE_TOKENS, type Invoice, type InvoiceInit } from "@tpl/shared/invoices";
import { SPOKE_SELECTOR } from "@tpl/shared/policy";
import { spokeToken } from "@tpl/shared/tokens";

// The parts the pay app shows too live in @tpl/shared/invoices (W8); re-exported so the app's imports stay put.
export {
  documentHash,
  ENTRY_LIMIT,
  ENTRY_STATES,
  entriesByInvoice,
  entryStateName,
  INVOICE_STATUS,
  INVOICE_TOKENS,
  invoiceLabel,
  newestIds,
  reasonText,
  type Entry,
  type Invoice,
  type InvoiceInit,
} from "@tpl/shared/invoices";

/**
 * Invoices (W7): the pure parts of creating and listing them. The registry holds invoices and the escrow holds the
 * money paid against them (C40–C46); the page reads both by id, newest first, so there is no event scan.
 */

/** The pay app's origin (W8, D66), built into the bundle; empty = the form shows no pay link. */
export const PAY_URL = (process.env.NEXT_PUBLIC_PAY_URL ?? "").replace(/\/+$/, "");

/**
 * The link a payer opens. The document's secret token goes in the fragment (`#doc=`): browsers never send the
 * fragment to a server, nor in a Referer header, so only the payer's browser sees it.
 */
export function payLink(base: string, invoiceId: bigint, docToken?: string): string {
  return `${base}/invoice/${invoiceId}${docToken ? `#doc=${docToken}` : ""}`;
}

/** The newest invoices the page reads. A testnet demo stays far below; a real one would page. */
export const INVOICE_LIMIT = 50;
/** The API stores documents up to 10 MB (B2, D70); a PDF invoice is far smaller. */
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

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
  // The registry would take it, but the payer could never pay it (W11b): the lane doesn't carry this token.
  if (BigInt(form.payerChain) === SPOKE_SELECTOR && !spokeToken(token)) {
    return { ok: false, error: `${token.symbol} can't be sent from Base Sepolia: choose USDC or CCIP-BnM.` };
  }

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

/** The new invoice's id, from the InvoiceCreated event in the receipt; undefined if it isn't there. */
export function createdInvoiceId(logs: Log[]): bigint | undefined {
  const [created] = parseEventLogs({ abi: invoiceRegistryAbi, eventName: "InvoiceCreated", logs });
  return created?.args.invoiceId;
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


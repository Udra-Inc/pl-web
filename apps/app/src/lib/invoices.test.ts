import { describe, expect, it } from "vitest";
import { encodeAbiParameters, encodeEventTopics, keccak256, stringToHex, zeroAddress, zeroHash, type Hex, type Log } from "viem";
import { invoiceRegistryAbi } from "@tpl/shared/generated";
import { NATIVE_ETH } from "@tpl/shared/policy";
import {
  buildInvoiceInit,
  canCancel,
  createdInvoiceId,
  dateInputValue,
  documentHash,
  dueDateSeconds,
  entriesByInvoice,
  entryStateName,
  INVOICE_TOKENS,
  invoiceLabel,
  newestIds,
  payLink,
  reasonText,
  type Entry,
  type Invoice,
  type InvoiceForm,
} from "./invoices";

const SEPOLIA = "16015286601757825753";
const CUSTOMER = "0xFABB0ac9d68B0B445fB7357272Ff202C5651694a";
const OPERATOR = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
const NOW = 1_800_000_000n; // 2027-01-15T08:00:00Z
const USDC_INDEX = INVOICE_TOKENS.findIndex((t) => t.symbol === "USDC");

const form = (over: Partial<InvoiceForm> = {}): InvoiceForm => ({
  payer: CUSTOMER,
  payerChain: SEPOLIA,
  dueDate: "2027-02-14",
  needsVerdict: false,
  tokenIndex: USDC_INDEX,
  amount: "50",
  docHash: zeroHash,
  ...over,
});

const invoice = (over: Partial<Invoice> = {}): Invoice => ({
  id: 1n,
  issuer: OPERATOR,
  payer: CUSTOMER,
  payerChain: BigInt(SEPOLIA),
  dueDate: NOW + 86_400n,
  needsVerdict: false,
  status: 1,
  token: INVOICE_TOKENS[USDC_INDEX].address,
  amount: 50_000_000n,
  paid: 0n,
  docHash: zeroHash,
  ...over,
});

const entry = (id: bigint, invoiceId: bigint): Entry => ({
  id,
  invoiceId,
  payer: CUSTOMER,
  sourceChain: BigInt(SEPOLIA),
  createdAt: NOW,
  state: 2,
  countsToInvoice: true,
  frozen: false,
  token: INVOICE_TOKENS[USDC_INDEX].address,
  amount: 1n,
  reason: zeroHash,
});

describe("dueDateSeconds", () => {
  it("is the end of that day in UTC", () => {
    expect(dueDateSeconds("2027-02-14")).toBe(BigInt(Date.UTC(2027, 1, 14, 23, 59, 59) / 1000));
  });

  it("refuses text that isn't a real date", () => {
    for (const text of ["", "2027-2-14", "2027-02-30", "2027-13-01", "14/02/2027"]) expect(dueDateSeconds(text)).toBeNull();
  });

  it("round-trips the form's default", () => {
    expect(dateInputValue(NOW, 30)).toBe("2027-02-14");
  });
});

describe("buildInvoiceInit", () => {
  it("refuses a token the payer couldn't send from Base (W11b)", () => {
    const BASE = "10344971235874465080";
    const index = (symbol: string) => INVOICE_TOKENS.findIndex((t) => t.symbol === symbol);
    expect(buildInvoiceInit(form({ payerChain: BASE, tokenIndex: index("WETH") }), NOW)).toEqual({
      ok: false,
      error: "WETH can't be sent from Base Sepolia: choose USDC or CCIP-BnM.",
    });
    for (const symbol of ["USDC", "CCIP-BnM"]) expect(buildInvoiceInit(form({ payerChain: BASE, tokenIndex: index(symbol) }), NOW).ok).toBe(true);
  });

  it("builds the registry's InvoiceInit", () => {
    const built = buildInvoiceInit(form({ payer: CUSTOMER.toLowerCase(), needsVerdict: true }), NOW);
    expect(built).toEqual({
      ok: true,
      init: {
        payer: CUSTOMER, // checksummed
        payerChain: BigInt(SEPOLIA),
        dueDate: dueDateSeconds("2027-02-14"),
        needsVerdict: true,
        token: INVOICE_TOKENS[USDC_INDEX].address,
        amount: 50_000_000n,
        docHash: zeroHash,
      },
    });
  });

  it("a blank payer means any active payee (address 0)", () => {
    const built = buildInvoiceInit(form({ payer: "  " }), NOW);
    expect(built.ok && built.init.payer).toBe(zeroAddress);
  });

  it("explains the first problem", () => {
    expect(buildInvoiceInit(form({ payer: "0x123" }), NOW)).toEqual({ ok: false, error: "The payer is not a valid address." });
    expect(buildInvoiceInit(form({ amount: "0" }), NOW)).toEqual({ ok: false, error: "The amount must be more than 0" });
    expect(buildInvoiceInit(form({ amount: "1.1234567" }), NOW)).toEqual({ ok: false, error: "At most 6 decimals for this token" });
    expect(buildInvoiceInit(form({ dueDate: "" }), NOW)).toEqual({ ok: false, error: "Choose a due date." });
    expect(buildInvoiceInit(form({ payerChain: "" }), NOW)).toEqual({ ok: false, error: "Choose the payer's chain." });
    expect(buildInvoiceInit(form({ tokenIndex: 99 }), NOW)).toEqual({ ok: false, error: "Choose a token." });
  });

  it("the due date must be after now, like the registry (dueDate > block.timestamp)", () => {
    const due = dueDateSeconds("2027-02-14")!;
    expect(buildInvoiceInit(form(), due - 1n).ok).toBe(true);
    expect(buildInvoiceInit(form(), due)).toEqual({ ok: false, error: "The due date must be in the future." });
    expect(buildInvoiceInit(form(), due + 1n).ok).toBe(false);
  });

  it("the date picker's minimum is today in UTC: accepted, and the day before refused", () => {
    const today = dateInputValue(NOW, 0);
    expect(today).toBe("2027-01-15");
    expect(buildInvoiceInit(form({ dueDate: today }), NOW).ok).toBe(true);
    expect(buildInvoiceInit(form({ dueDate: "2027-01-14" }), NOW)).toEqual({ ok: false, error: "The due date must be in the future." });
  });
});

describe("tokens and documents", () => {
  it("ETH is not an invoice token (the escrow takes ERC-20 only)", () => {
    expect(INVOICE_TOKENS.map((t) => t.address)).not.toContain(NATIVE_ETH);
    expect(INVOICE_TOKENS.map((t) => t.symbol)).toEqual(["WETH", "USDC", "CCIP-BnM"]);
  });

  it("the document hash is keccak256 of its bytes", () => {
    const bytes = new TextEncoder().encode("invoice #1");
    expect(documentHash(bytes)).toBe(keccak256(stringToHex("invoice #1")));
    expect(documentHash(new Uint8Array())).not.toBe(zeroHash);
  });
});

describe("createdInvoiceId", () => {
  const createdLog = (invoiceId: bigint): Log =>
    ({
      address: zeroAddress,
      topics: encodeEventTopics({ abi: invoiceRegistryAbi, eventName: "InvoiceCreated", args: { invoiceId, issuer: OPERATOR } }) as [Hex, ...Hex[]],
      data: encodeAbiParameters(
        [{ type: "address" }, { type: "uint256" }, { type: "bytes32" }],
        [INVOICE_TOKENS[USDC_INDEX].address, 50_000_000n, zeroHash],
      ),
      blockNumber: 1n,
      logIndex: 0,
      transactionIndex: 0,
      transactionHash: zeroHash,
      blockHash: zeroHash,
      removed: false,
    }) as Log;

  it("reads the id from the receipt", () => {
    expect(createdInvoiceId([createdLog(7n)])).toBe(7n);
  });

  it("is undefined without the event", () => {
    expect(createdInvoiceId([])).toBeUndefined();
  });
});

describe("listing", () => {
  it("newestIds counts down from the newest, within the limit", () => {
    expect(newestIds(3n, 50)).toEqual([3n, 2n, 1n]);
    expect(newestIds(100n, 2)).toEqual([100n, 99n]);
    expect(newestIds(0n, 50)).toEqual([]);
  });

  it("groups escrow entries by invoice, oldest first, without unmatched transfers", () => {
    const grouped = entriesByInvoice([entry(3n, 1n), entry(1n, 1n), entry(2n, 2n), entry(4n, 0n)]);
    expect([...grouped.keys()]).toEqual([1n, 2n]);
    expect(grouped.get(1n)!.map((e) => e.id)).toEqual([1n, 3n]);
  });

  it("labels an invoice by status, payment and due date", () => {
    expect(invoiceLabel(invoice(), NOW)).toBe("Open");
    expect(invoiceLabel(invoice({ paid: 1n }), NOW)).toBe("Partly paid");
    expect(invoiceLabel(invoice({ paid: 50_000_000n }), NOW)).toBe("Paid");
    expect(invoiceLabel(invoice({ dueDate: NOW }), NOW)).toBe("Open"); // due at the last second, not yet overdue
    expect(invoiceLabel(invoice({ dueDate: NOW - 1n }), NOW)).toBe("Overdue");
    expect(invoiceLabel(invoice({ dueDate: NOW - 1n, paid: 1n }), NOW)).toBe("Overdue, partly paid");
    expect(invoiceLabel(invoice({ status: 2 }), NOW)).toBe("Cancelled");
  });

  it("only the issuer cancels, only while open and unpaid", () => {
    expect(canCancel(invoice(), OPERATOR)).toBe(true);
    expect(canCancel(invoice(), OPERATOR.toLowerCase() as `0x${string}`)).toBe(true);
    expect(canCancel(invoice(), CUSTOMER)).toBe(false);
    expect(canCancel(invoice(), undefined)).toBe(false);
    expect(canCancel(invoice({ paid: 1n }), OPERATOR)).toBe(false);
    expect(canCancel(invoice({ status: 2 }), OPERATOR)).toBe(false);
  });

  it("names entry states and reasons", () => {
    expect(entryStateName(3)).toBe("FLAGGED");
    expect(entryStateName(99)).toBe("state 99");
    expect(reasonText(zeroHash)).toBe("");
    expect(reasonText(stringToHex("PAYER_NOT_ALLOWED", { size: 32 }))).toBe("PAYER_NOT_ALLOWED");
  });
});

describe("payLink", () => {
  it("puts the document token in the fragment, never in the path or query", () => {
    const token = "N8QhY63N9h-AGPWGqtnT1BKiW0C72XIn_Q8rBf5ANt4";
    const link = new URL(payLink("https://pay.example", 12n, token));
    expect(link.pathname).toBe("/invoice/12");
    expect(link.search).toBe("");
    expect(link.hash).toBe(`#doc=${token}`);
  });

  it("has no fragment without a document", () => {
    expect(payLink("https://pay.example", 3n)).toBe("https://pay.example/invoice/3");
  });
});

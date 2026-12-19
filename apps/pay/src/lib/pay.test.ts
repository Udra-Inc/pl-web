import { describe, expect, it, vi } from "vitest";
import { encodeAbiParameters, encodeEventTopics, keccak256, stringToHex, zeroAddress, zeroHash, type Hex, type Log } from "viem";
import { escrowAbi } from "@tpl/shared/generated";
import { INVOICE_TOKENS, type Invoice } from "@tpl/shared/invoices";
import { fetchVerifiedDocument } from "./document";
import { checkPayment, docTokenFromHash, entryMessage, invoiceProblem, parseInvoiceId, payWarnings, recordedEntryIds, remaining, type Payer } from "./pay";

const SEPOLIA = 16015286601757825753n;
const BASE_SEPOLIA = 10344971235874465080n;
const CUSTOMER = "0xFABB0ac9d68B0B445fB7357272Ff202C5651694a";
const OTHER = "0xBcd4042DE499D14e55001CcbB24a551F3b954096";
const NOW = 1_800_000_000n;
const USDC = INVOICE_TOKENS.find((t) => t.symbol === "USDC")!;
const TOKEN = "N8QhY63N9h-AGPWGqtnT1BKiW0C72XIn_Q8rBf5ANt4";

const invoice = (over: Partial<Invoice> = {}): Invoice => ({
  id: 7n,
  issuer: "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
  payer: CUSTOMER,
  payerChain: SEPOLIA,
  dueDate: NOW + 86_400n,
  needsVerdict: false,
  status: 1,
  token: USDC.address,
  amount: 50_000_000n,
  paid: 0n,
  docHash: zeroHash,
  ...over,
});
const payer = (over: Partial<Payer> = {}): Payer => ({ account: CUSTOMER, onHubChain: true, balance: 1_000_000_000n, ...over });

describe("invoiceProblem", () => {
  it("lets an open, unpaid hub invoice in a known token through", () => {
    expect(invoiceProblem(invoice(), SEPOLIA, USDC)).toBeNull();
    expect(invoiceProblem(invoice({ paid: 49_999_999n }), SEPOLIA, USDC)).toBeNull(); // 1 unit left
  });

  it("explains why an invoice can't be paid here", () => {
    expect(invoiceProblem(invoice({ status: 0 }), SEPOLIA, USDC)).toBe("There is no invoice #7.");
    expect(invoiceProblem(invoice({ status: 2 }), SEPOLIA, USDC)).toBe("This invoice was cancelled by its issuer.");
    expect(invoiceProblem(invoice({ paid: 50_000_000n }), SEPOLIA, USDC)).toBe("This invoice is paid in full.");
    expect(invoiceProblem(invoice({ payerChain: BASE_SEPOLIA }), SEPOLIA, USDC)).toBe(
      "This invoice is to be paid from Base Sepolia; paying from there comes later.",
    );
    expect(invoiceProblem(invoice(), SEPOLIA, undefined)).toBe("This invoice is in a token this page doesn't support.");
  });
});

describe("checkPayment", () => {
  it("accepts the billed wallet paying up to what is left (case-insensitive address)", () => {
    expect(checkPayment(invoice(), USDC, payer({ account: CUSTOMER.toLowerCase() as Hex }), "50")).toEqual({ ok: true, amount: 50_000_000n });
    expect(checkPayment(invoice({ paid: 20_000_000n }), USDC, payer(), "30")).toEqual({ ok: true, amount: 30_000_000n });
  });

  it("refuses more than is left (the extra would only be held as an overpayment)", () => {
    expect(checkPayment(invoice({ paid: 20_000_000n }), USDC, payer(), "30.000001")).toEqual({
      ok: false,
      error: "At most 30 USDC: that is what is left to pay.",
    });
  });

  it("refuses a wallet other than the billed one (its money would be FLAGGED)", () => {
    expect(checkPayment(invoice(), USDC, payer({ account: OTHER }), "50")).toEqual({
      ok: false,
      error: "This invoice is billed to 0xFABB…694a. Connect that wallet: money from any other wallet is held for review.",
    });
    expect(checkPayment(invoice({ payer: zeroAddress }), USDC, payer({ account: OTHER }), "50").ok).toBe(true); // open invoice
  });

  it("needs a connected wallet on the hub chain, a valid amount and the balance", () => {
    expect(checkPayment(invoice(), USDC, payer({ account: undefined }), "50")).toEqual({ ok: false, error: "Connect a wallet to pay." });
    expect(checkPayment(invoice(), USDC, payer({ onHubChain: false }), "50")).toEqual({ ok: false, error: "Switch your wallet to the invoice's chain." });
    expect(checkPayment(invoice(), USDC, payer(), "0")).toEqual({ ok: false, error: "The amount must be more than 0" });
    expect(checkPayment(invoice(), USDC, payer({ balance: 49_999_999n }), "50")).toEqual({
      ok: false,
      error: "Your wallet holds only 49.999999 USDC.",
    });
    expect(checkPayment(invoice(), USDC, payer({ balance: 50_000_000n }), "50").ok).toBe(true); // exactly enough
    expect(checkPayment(invoice(), USDC, payer({ balance: undefined }), "50").ok).toBe(true); // still loading: the token checks
  });
});

describe("payWarnings", () => {
  it("warns about late payments only after the due date (the Escrow's rule: createdAt > dueDate)", () => {
    expect(payWarnings(invoice({ dueDate: NOW }), NOW)).toEqual([]);
    expect(payWarnings(invoice({ dueDate: NOW - 1n }), NOW)[0]).toMatch(/past its due date/);
  });

  it("warns about open invoices and compliance checks", () => {
    expect(payWarnings(invoice({ payer: zeroAddress, needsVerdict: true }), NOW)).toEqual([
      "This invoice is open to any payer the treasury has approved; money from other wallets is held for review.",
      "A compliance check runs before the treasury takes the money.",
    ]);
  });

  it("remaining never goes below zero", () => {
    expect(remaining(invoice({ paid: 60_000_000n }))).toBe(0n);
  });
});

describe("reading the result", () => {
  const recorded = (entryId: bigint): Log =>
    ({
      address: zeroAddress,
      topics: encodeEventTopics({ abi: escrowAbi, eventName: "EntryRecorded", args: { entryId, invoiceId: 7n, payer: CUSTOMER } }) as [Hex, ...Hex[]],
      data: encodeAbiParameters([{ type: "uint64" }, { type: "address" }, { type: "uint256" }], [SEPOLIA, USDC.address, 1n]),
      blockNumber: 1n,
      logIndex: 0,
      transactionIndex: 0,
      transactionHash: zeroHash,
      blockHash: zeroHash,
      removed: false,
    }) as Log;

  it("finds every entry the payment recorded", () => {
    expect(recordedEntryIds([recorded(3n), recorded(4n)])).toEqual([3n, 4n]);
    expect(recordedEntryIds([])).toEqual([]);
  });

  it("explains each entry state in plain words, with the reason", () => {
    expect(entryMessage({ state: 2, reason: zeroHash })).toBe("Received and cleared: the treasury can take it.");
    expect(entryMessage({ state: 3, reason: stringToHex("LATE", { size: 32 }) })).toMatch(/^Received, but held for review \(LATE\)/);
    expect(entryMessage({ state: 4, reason: stringToHex("OVERPAID", { size: 32 }) })).toBe("Rejected (OVERPAID): the money can be claimed back.");
  });
});

describe("links", () => {
  it("reads the document token from the fragment only when well-formed", () => {
    expect(docTokenFromHash(`#doc=${TOKEN}`)).toBe(TOKEN);
    expect(docTokenFromHash("#doc=short")).toBeUndefined();
    expect(docTokenFromHash("")).toBeUndefined();
  });

  it("parses the invoice id from the path", () => {
    expect(parseInvoiceId("12")).toBe(12n);
    for (const bad of ["0", "-1", "1.5", "abc", "01"]) expect(parseInvoiceId(bad)).toBeNull();
  });
});

describe("fetchVerifiedDocument", () => {
  const PDF = new TextEncoder().encode("%PDF-1.7\ninvoice 7");
  const respond = (status: number, body: Uint8Array | string, type = "application/pdf") =>
    vi.fn(async () => new Response(body as BodyInit, { status, headers: { "content-type": type } }));

  it("returns the file when its hash matches the on-chain one", async () => {
    const fetchFn = respond(200, PDF);
    const result = await fetchVerifiedDocument("https://api.example", 7n, TOKEN, keccak256(PDF), fetchFn);
    expect(result).toEqual({ ok: true, bytes: PDF, contentType: "application/pdf", filename: "invoice-7.pdf" });
    expect(fetchFn).toHaveBeenCalledWith(`https://api.example/documents/${TOKEN}`, expect.objectContaining({ referrerPolicy: "no-referrer" }));
  });

  it("never offers a file that doesn't match, whatever the API says", async () => {
    const swapped = await fetchVerifiedDocument("https://api.example", 7n, TOKEN, keccak256(PDF), respond(200, "%PDF-1.7\nother"));
    expect(swapped).toEqual({ ok: false, reason: "The file doesn't match the document this invoice was created with. Don't rely on it." });
  });

  it("explains a bad link, a failing service and an unreachable one", async () => {
    expect(await fetchVerifiedDocument("x", 7n, TOKEN, keccak256(PDF), respond(404, "{}"))).toMatchObject({ reason: expect.stringMatching(/isn't valid/) });
    expect(await fetchVerifiedDocument("x", 7n, TOKEN, keccak256(PDF), respond(500, "{}"))).toMatchObject({ reason: "The document service failed (HTTP 500)." });
    const down = vi.fn(async () => Promise.reject(new TypeError("Failed to fetch")));
    expect(await fetchVerifiedDocument("x", 7n, TOKEN, keccak256(PDF), down)).toMatchObject({ reason: expect.stringMatching(/can't be reached/) });
  });

  it("refuses an unexpected file type even with the right bytes", async () => {
    const html = await fetchVerifiedDocument("x", 7n, TOKEN, keccak256(PDF), respond(200, PDF, "text/html"));
    expect(html).toEqual({ ok: false, reason: "The document has an unexpected file type." });
  });
});

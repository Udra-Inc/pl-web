import { stringToHex, zeroHash, type Address } from "viem";
import { describe, expect, it } from "vitest";
import type { Entry } from "@tpl/shared/invoices";
import { canClaim, myRefunds, refundMessage, refundStatus } from "./refunds";

const SEPOLIA = 16015286601757825753n;
const BASE_SEPOLIA = 10344971235874465080n;
const PAYER: Address = "0xFABB0ac9d68B0B445fB7357272Ff202C5651694a";
const OTHER: Address = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
const WRONG_PAYER = stringToHex("WRONG_PAYER", { size: 32 });

const entry = (overrides: Partial<Entry> = {}): Entry => ({
  id: 7n,
  invoiceId: 5n,
  payer: PAYER,
  sourceChain: SEPOLIA,
  createdAt: 1_800_000_000n,
  state: 4, // REJECTED
  countsToInvoice: false,
  frozen: false,
  token: "0xa513E6E4b8f2a923D98304ec87F64353C4D5C853",
  amount: 20_000_000n,
  reason: WRONG_PAYER,
  ...overrides,
});

describe("refundStatus (the Escrow's claimRefund rules)", () => {
  it("a REJECTED, unfrozen payment made on the hub is claimable", () => {
    expect(refundStatus(entry(), SEPOLIA)).toEqual({ kind: "claimable" });
  });

  it("frozen, paid from another chain, already refunded, or never rejected: not claimable here", () => {
    expect(refundStatus(entry({ frozen: true }), SEPOLIA)).toEqual({ kind: "frozen" });
    expect(refundStatus(entry({ sourceChain: BASE_SEPOLIA }), SEPOLIA)).toEqual({ kind: "cross-chain", chain: "Base Sepolia" });
    expect(refundStatus(entry({ state: 6 }), SEPOLIA)).toEqual({ kind: "refunded" });
    for (const state of [1, 2, 3, 5, 7]) expect(refundStatus(entry({ state }), SEPOLIA)).toEqual({ kind: "not-refundable" });
  });
});

describe("refundMessage", () => {
  it("explains each case in plain words, with the approvers' reason", () => {
    expect(refundMessage(entry(), { kind: "claimable" })).toBe("Rejected (WRONG_PAYER): you can take this money back.");
    expect(refundMessage(entry(), { kind: "frozen" })).toMatch(/frozen while the treasury reviews it/);
    expect(refundMessage(entry(), { kind: "cross-chain", chain: "Base Sepolia" })).toMatch(/paid from Base Sepolia/);
    expect(refundMessage(entry({ reason: zeroHash }), { kind: "claimable" })).toBe("Rejected: you can take this money back.");
  });
});

describe("myRefunds and canClaim", () => {
  it("lists only this wallet's rejected and refunded payments, newest first", () => {
    const list = myRefunds(
      [entry({ id: 1n }), entry({ id: 3n, state: 6 }), entry({ id: 2n, payer: OTHER }), entry({ id: 4n, state: 2 })],
      PAYER.toLowerCase() as Address,
    );
    expect(list.map((e) => e.id)).toEqual([3n, 1n]);
  });

  it("only the payer may claim (the Escrow's NotPayer rule), and only a claimable payment", () => {
    expect(canClaim(entry(), PAYER, SEPOLIA)).toBe(true);
    expect(canClaim(entry(), OTHER, SEPOLIA)).toBe(false);
    expect(canClaim(entry(), undefined, SEPOLIA)).toBe(false);
    expect(canClaim(entry({ frozen: true }), PAYER, SEPOLIA)).toBe(false);
  });
});

import { privateKeyToAccount } from "viem/accounts";
import { stringToHex, zeroAddress, zeroHash, type Address } from "viem";
import { describe, expect, it } from "vitest";
import type { Entry } from "@tpl/shared/invoices";
import { assignDetail, decisionTypedData, type Decision } from "./decision";
import {
  decisionJson,
  decisionPackage,
  decisionSummary,
  deciderProblems,
  entryProblem,
  makerProblems,
  needsDecision,
  parseDecisionPackage,
  reasonCode,
  refundableToSpoke,
  refundGas,
  settleableIds,
  signedByChecker,
  type MakerContext,
} from "./escrowDecisions";

// Anvil's public test keys (accounts 6 and 7): never real ones.
const checker = privateKeyToAccount("0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e");
const maker = privateKeyToAccount("0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356");
const ESCROW: Address = "0x68B1D87F95878fE05B998F19b66F4baba5De1aed";
const CHAIN = 31337;
const ISSUER: Address = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
const PAYER: Address = "0xFABB0ac9d68B0B445fB7357272Ff202C5651694a";
const NOW = 1_800_000_000n;
const REASON = stringToHex("WRONG_PAYER", { size: 32 });
const APPROVER = { approver: true, agent: false };

const entry = (overrides: Partial<Entry> = {}): Entry => ({
  id: 7n,
  invoiceId: 5n,
  payer: PAYER,
  sourceChain: 16015286601757825753n,
  createdAt: NOW,
  state: 3, // FLAGGED
  countsToInvoice: true,
  frozen: false,
  token: "0xa513E6E4b8f2a923D98304ec87F64353C4D5C853",
  amount: 20_000_000n,
  reason: stringToHex("PAYER_NOT_ALLOWED", { size: 32 }),
  ...overrides,
});
const decision = (overrides: Partial<Decision> = {}): Decision => ({
  entryId: 7n,
  action: "CLEAR",
  detail: zeroHash,
  checker: checker.address,
  nonce: 1n,
  deadline: NOW + 3_600n,
  ...overrides,
});
async function signed(overrides: Partial<Decision> = {}, signer = checker) {
  const d = decision(overrides);
  return decisionPackage(ESCROW, CHAIN, d, await signer.signTypedData(decisionTypedData(ESCROW, CHAIN, d)));
}
const context = (overrides: Partial<MakerContext> = {}): MakerContext => ({
  escrow: ESCROW,
  chainId: CHAIN,
  entry: entry(),
  issuer: ISSUER,
  maker: maker.address,
  makerRoles: APPROVER,
  now: NOW,
  ...overrides,
});

describe("reasonCode", () => {
  it("takes 1–31 capitals, digits or _ as readable bytes32", () => {
    expect(reasonCode(" WRONG_PAYER ")).toEqual({ ok: true, detail: REASON });
    expect(reasonCode("A".repeat(31)).ok).toBe(true);
    for (const bad of ["", "A".repeat(32), "wrong payer", "ÜBER"]) expect(reasonCode(bad).ok).toBe(false);
  });
});

describe("entryProblem and needsDecision", () => {
  it("CLEAR and REJECT apply to FLAGGED and AWAITING_VERDICT; nothing to frozen or finished payments", () => {
    expect(entryProblem("CLEAR", entry())).toBeNull();
    expect(entryProblem("REJECT", entry({ state: 1 }))).toBeNull();
    expect(entryProblem("CLEAR", entry({ state: 2 }))).toBe("CLEAR doesn't apply to a payment that is CLEARED.");
    expect(entryProblem("CLEAR", entry({ frozen: true }))).toBe("The payment is frozen: nothing may move it.");
    expect(entryProblem("REJECT", entry({ payer: zeroAddress }))).toBe("The payment has no payer to refund.");
    expect(needsDecision(entry())).toBe(true);
    expect(needsDecision(entry({ state: 7 }))).toBe(false); // UNMATCHED: assigning comes later
  });
});

describe("deciderProblems", () => {
  it("an APPROVER who is neither an AGENT nor the invoice's issuer", () => {
    expect(deciderProblems(checker.address, APPROVER, ISSUER)).toEqual([]);
    expect(deciderProblems(checker.address, { approver: false, agent: true }, checker.address)).toEqual([
      "This wallet is not an APPROVER member.",
      "AGENT members can't decide on payments.",
      "The invoice's issuer can't decide on its payments.",
    ]);
    expect(deciderProblems(checker.address, APPROVER, zeroAddress)).toEqual([]); // no invoice, no issuer
  });
});

describe("makerProblems", () => {
  it("none for a valid decision from another approver", async () => {
    expect(makerProblems(await signed(), context())).toEqual([]);
  });

  it("the checker can't also be the maker", async () => {
    expect(makerProblems(await signed(), context({ maker: checker.address }))).toContain("You signed this decision: another approver must submit it.");
  });

  it("valid until the deadline second (the Escrow: block.timestamp <= deadline)", async () => {
    const pkg = await signed();
    expect(makerProblems(pkg, context({ now: pkg.signed.decision.deadline }))).toEqual([]);
    expect(makerProblems(pkg, context({ now: pkg.signed.decision.deadline + 1n }))).toContain("The decision has expired.");
  });

  it("catches another escrow, another payment, a moved-on entry and a bad detail", async () => {
    expect(makerProblems(await signed(), context({ chainId: 1 }))).toContain("The decision is for another escrow or chain.");
    expect(makerProblems(await signed({ entryId: 8n }), context())).toContain("The decision is for another payment.");
    expect(makerProblems(await signed(), context({ entry: entry({ state: 2 }) }))).toContain("CLEAR doesn't apply to a payment that is CLEARED.");
    expect(makerProblems(await signed({ action: "REJECT" }), context())).toContain("A REJECT decision needs a reason.");
    expect(makerProblems(await signed(), context({ issuer: checker.address }))).toContain("The decision was signed by the invoice's issuer.");
  });
});

describe("signedByChecker", () => {
  it("recovers the named checker; a decision claiming someone else fails", async () => {
    const pkg = await signed();
    expect(await signedByChecker(pkg)).toBe(true);
    const forged = { ...pkg, signed: { ...pkg.signed, decision: { ...pkg.signed.decision, checker: maker.address } } };
    expect(await signedByChecker(forged)).toBe(false);
    expect(await signedByChecker({ ...pkg, signed: { ...pkg.signed, signature: "0x1234" } })).toBe(false);
  });
});

describe("packages", () => {
  it("round-trips through the API's JSON form", async () => {
    const pkg = await signed({ action: "REJECT", detail: REASON });
    expect(parseDecisionPackage(decisionJson(pkg))).toEqual(pkg);
  });

  it("refuses malformed fields (the API is untrusted)", async () => {
    const json = decisionJson(await signed()) as { signed: { decision: Record<string, unknown> } };
    for (const [field, value] of [["entryId", "-1"], ["action", "SEND"], ["detail", "0x12"], ["checker", "0x123"]] as const) {
      const bad = structuredClone(json);
      bad.signed.decision[field] = value;
      expect(() => parseDecisionPackage(bad)).toThrow(/Bad decision package/);
    }
    expect(() => parseDecisionPackage({ ...(json as object), kind: "tpl-proposal" })).toThrow(/kind/);
  });

  it("reads an assignment and checks its detail", async () => {
    const pkg = { ...(await signed({ action: "ASSIGN", detail: assignDetail(5n, PAYER) })), assignment: { invoiceId: 5n, payer: PAYER } };
    expect(parseDecisionPackage(decisionJson(pkg))).toEqual(pkg);
  });
});

describe("summaries and settling", () => {
  it("explains a decision in plain words", () => {
    expect(decisionSummary(decision())).toBe("Clear payment #7: the treasury may take the money.");
    expect(decisionSummary(decision({ action: "REJECT", detail: REASON }))).toBe("Reject payment #7 (WRONG_PAYER): the payer may take the money back.");
  });

  it("settles only CLEARED payments that aren't frozen", () => {
    expect(settleableIds([entry({ id: 1n, state: 2 }), entry({ id: 2n, state: 2, frozen: true }), entry({ id: 3n })])).toEqual([1n]);
  });

  it("sends back to Base only rejected, unfrozen money that came from there (W11b)", () => {
    const BASE = 10344971235874465080n;
    expect(refundableToSpoke(entry({ state: 4, sourceChain: BASE }))).toBe(true);
    expect(refundableToSpoke(entry({ state: 4 }))).toBe(false); // paid on the hub: the payer claims it (W10)
    expect(refundableToSpoke(entry({ state: 4, sourceChain: BASE, frozen: true }))).toBe(false);
    expect(refundableToSpoke(entry({ state: 4, sourceChain: BASE, payer: zeroAddress }))).toBe(false);
    for (const state of [1, 2, 3, 5, 6, 7]) expect(refundableToSpoke(entry({ state, sourceChain: BASE }))).toBe(false);
  });

  it("gives the refund half as much gas again as estimated", () => {
    expect(refundGas(1_000_000n)).toBe(1_500_000n);
  });
});

import { describe, expect, it } from "vitest";
import type { Address } from "viem";
import { HUB_SELECTOR, SPOKE_SELECTOR } from "@tpl/shared/policy";
import { TOKENS } from "@tpl/shared/tokens";
import { firstArrivalBlock, LANE_TOKENS, maxFeeFor, payoutProblems, payoutsIn, payoutStage, payoutWarnings, routeProblem, type Landing, type PayoutLane } from "./payouts";
import { payoutCalls, transferCall, type Payout } from "./proposal";

const address = (symbol: string) => TOKENS.find((t) => t.symbol === symbol)!.address;
const USDC = address("USDC");
const PAYEE: Address = "0x2222222222222222222222222222222222222222";
const ETH = 10n ** 18n;
const payout = (changes: Partial<Payout> = {}): Payout => ({ chainSelector: SPOKE_SELECTOR, payee: PAYEE, token: USDC, amount: 100n, maxFee: ETH / 500n, ...changes });
const lane = (changes: Partial<PayoutLane> = {}): PayoutLane => ({ sendingPaused: false, receivingPaused: false, available: { [USDC.toLowerCase()]: 100n }, ...changes });

describe("what a payout is", () => {
  it("only USDC and CCIP-BnM go to Base, and only to Base", () => {
    expect(LANE_TOKENS.map((t) => t.symbol)).toEqual(["USDC", "CCIP-BnM"]);
    expect(routeProblem(payout())).toBeNull();
    expect(routeProblem(payout({ token: address("WETH") }))).toBe("WETH can't be sent to Base Sepolia");
    expect(routeProblem(payout({ chainSelector: HUB_SELECTOR }))).toBe("Payouts to Sepolia aren't supported");
  });

  it("finds the payouts among a proposal's calls", () => {
    expect(payoutsIn(undefined)).toEqual([]);
    expect(payoutsIn([transferCall(USDC, PAYEE, 1n), ...payoutCalls(PAYEE, payout())])).toMatchObject([payout()]);
  });
});

describe("maxFeeFor: twice the fee, rounded up to 0.0001 ETH", () => {
  it.each([
    [ETH / 1000n, ETH / 500n], // 0.001 → 0.002, already round
    [1_018_304_175_679_595n, 2_100_000_000_000_000n], // the fee of a live message → 0.0021
    [1n, 10n ** 14n],
  ])("%s → %s", (quote, max) => expect(maxFeeFor(quote)).toBe(max));
});

describe("payoutProblems (would fail if executed now)", () => {
  const input = { payouts: [payout()], quotes: [ETH / 500n], safeEth: ETH / 500n, lane: lane() };

  it("boundary: a fee equal to the maximum and a Safe holding exactly it are fine; one wei off is not", () => {
    expect(payoutProblems(input)).toEqual([]);
    expect(payoutProblems({ ...input, quotes: [ETH / 500n + 1n] })[0]).toContain("more than the 0.002 ETH this proposal allows");
    expect(payoutProblems({ ...input, safeEth: ETH / 500n - 1n })[0]).toContain("but needs 0.002 ETH at hand");
  });

  it("two payouts need both fees", () => {
    expect(payoutProblems({ ...input, payouts: [payout(), payout()], quotes: [1n, 1n] })[0]).toContain("needs 0.004 ETH");
  });

  it("a paused lane; and nothing at all without payouts", () => {
    expect(payoutProblems({ ...input, lane: lane({ sendingPaused: true }) })).toEqual(["Sending to Base Sepolia is paused right now"]);
    expect(payoutProblems({ payouts: [], quotes: [], safeEth: 0n, lane: lane({ sendingPaused: true }) })).toEqual([]);
  });
});

describe("payoutWarnings (sent, but held on Base)", () => {
  it("boundary on Base's daily limit, adding up payouts of the same token", () => {
    expect(payoutWarnings([payout()], lane())).toEqual([]);
    expect(payoutWarnings([payout({ amount: 101n })], lane())[0]).toContain("daily limit");
    expect(payoutWarnings([payout({ amount: 60n }), payout({ amount: 60n })], lane())[0]).toContain("daily limit");
    expect(payoutWarnings([], lane({ receivingPaused: true }))).toEqual([]);
  });

  it("Base has paused receiving", () => {
    expect(payoutWarnings([payout()], lane({ receivingPaused: true }))[0]).toContain("has paused what arrives");
  });
});

describe("payoutStage", () => {
  const held = (released: boolean): Landing => ({ kind: "held", tx: "0x01", heldId: 1n, reason: "0x", released });

  it("SENT until its block is final, then IN_TRANSIT until Base reports it", () => {
    expect(payoutStage(101n, 100n, undefined)).toBe("SENT");
    expect(payoutStage(100n, 100n, undefined)).toBe("IN_TRANSIT");
    expect(payoutStage(100n, 100n, { kind: "delivered", tx: "0x01" })).toBe("DELIVERED");
  });

  it("held money hasn't reached the payee until it is released", () => {
    expect(payoutStage(1n, 100n, held(false))).toBe("HELD");
    expect(payoutStage(1n, 100n, held(true))).toBe("DELIVERED");
  });
});

it("firstArrivalBlock goes back one block per 2 seconds plus an hour, never below 0", () => {
  expect(firstArrivalBlock(1_000n, { number: 100_000n, timestamp: 21_000n })).toBe(100_000n - 10_000n - 1_800n);
  expect(firstArrivalBlock(22_000n, { number: 100_000n, timestamp: 21_000n })).toBe(98_200n); // Sepolia's clock ahead
  expect(firstArrivalBlock(0n, { number: 50n, timestamp: 21_000n })).toBe(0n);
});

import { describe, expect, it } from "vitest";
import type { Hex } from "viem";
import { feeToSend, formatFee, lookbackFrom, onTheWay, spokeProblem, spokeWarnings, totalAmount, type LaneState, type SentPayment } from "./crossChain";

const id = (n: number): Hex => `0x${n.toString(16).padStart(64, "a")}`;
const sent = (n: number, amount: bigint): SentPayment => ({ messageId: id(n), amount, tx: id(1000 + n) });
const NOW = 1_800_000_000n;
const open: LaneState = { sendingPaused: false, receivingPaused: false, available: 100n };

describe("payments on their way from Base", () => {
  it("are the sent ones whose message id hasn't arrived, whatever the letter case", () => {
    const all = [sent(1, 10n), sent(2, 20n), sent(3, 30n)];
    expect(onTheWay(all, [id(2).toUpperCase().replace("0X", "0x") as Hex])).toEqual([all[0], all[2]]);
    expect(onTheWay(all, [])).toEqual(all);
    expect(onTheWay(all, [id(1), id(2), id(3)])).toEqual([]);
    expect(totalAmount(onTheWay(all, [id(2)]))).toBe(40n);
  });

  it("two equal payments are told apart by message id, not by amount", () => {
    expect(onTheWay([sent(1, 10n), sent(2, 10n)], [id(1)])).toEqual([sent(2, 10n)]);
  });

  it("the search never starts below block 0", () => {
    expect(lookbackFrom(5n, 9_000n)).toBe(0n);
    expect(lookbackFrom(10_000n, 9_000n)).toBe(1_000n);
  });
});

describe("the CCIP fee", () => {
  it("is sent with 10% to spare and never shown lower than it is", () => {
    expect(feeToSend(1_000n)).toBe(1_100n);
    expect(formatFee(978_541_130_901_988n)).toBe("0.000979 ETH");
    expect(formatFee(1_000_000_000_000n)).toBe("0.000001 ETH");
  });

  it("must be covered by the wallet's ETH on Base, buffer included", () => {
    expect(spokeProblem({ lane: open, fee: 10n ** 15n, ethBalance: 11n * 10n ** 14n })).toBeNull();
    expect(spokeProblem({ lane: open, fee: 10n ** 15n, ethBalance: 11n * 10n ** 14n - 1n })).toMatch(/needs about 0\.0011 ETH on Base Sepolia/);
    expect(spokeProblem({ lane: undefined, fee: undefined, ethBalance: undefined })).toBeNull(); // still loading
  });
});

describe("the lane", () => {
  it("paused on Base blocks the payment; paused on the hub only warns (the money is held)", () => {
    expect(spokeProblem({ lane: { ...open, sendingPaused: true }, fee: undefined, ethBalance: undefined })).toMatch(/paused right now/);
    const held = { ...open, receivingPaused: true };
    expect(spokeProblem({ lane: held, fee: undefined, ethBalance: undefined })).toBeNull();
    expect(spokeWarnings({ lane: held, amount: 1n, dueDate: NOW + 86_400n, now: NOW })).toEqual([expect.stringMatching(/held for review when it arrives/)]);
  });

  it("warns above what the daily limit still allows, not at it", () => {
    const input = { lane: open, dueDate: NOW + 86_400n, now: NOW };
    expect(spokeWarnings({ ...input, amount: 100n })).toEqual([]);
    expect(spokeWarnings({ ...input, amount: 101n })).toEqual([expect.stringMatching(/daily cross-chain limit/)]);
  });

  it("warns when the invoice is due within the delivery time", () => {
    const input = { lane: open, amount: 1n, now: NOW };
    expect(spokeWarnings({ ...input, dueDate: NOW + 3_600n })).toEqual([]);
    expect(spokeWarnings({ ...input, dueDate: NOW + 3_599n })).toEqual([expect.stringMatching(/due very soon/)]);
    expect(spokeWarnings({ ...input, dueDate: NOW - 1n })).toEqual([]); // already late: payWarnings says so
  });
});

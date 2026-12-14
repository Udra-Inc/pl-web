import { describe, expect, it } from "vitest";
import { blockRanges, byChainOrder } from "./logs";

describe("blockRanges", () => {
  it("covers the range exactly, in steps of at most `step` blocks", () => {
    expect(blockRanges(100n, 125n, 10n)).toEqual([
      [100n, 109n],
      [110n, 119n],
      [120n, 125n],
    ]);
  });

  it("boundary: a range of exactly one step is one call; one block more is two", () => {
    expect(blockRanges(0n, 9n, 10n)).toEqual([[0n, 9n]]);
    expect(blockRanges(0n, 10n, 10n)).toEqual([
      [0n, 9n],
      [10n, 10n],
    ]);
  });

  it("a single block, and an empty range (to < from)", () => {
    expect(blockRanges(5n, 5n, 10n)).toEqual([[5n, 5n]]);
    expect(blockRanges(6n, 5n, 10n)).toEqual([]);
  });
});

describe("byChainOrder", () => {
  it("sorts by block, then by log index", () => {
    const logs = [
      { blockNumber: 2n, logIndex: 0 },
      { blockNumber: 1n, logIndex: 5 },
      { blockNumber: 1n, logIndex: 2 },
    ];
    expect([...logs].sort(byChainOrder)).toEqual([
      { blockNumber: 1n, logIndex: 2 },
      { blockNumber: 1n, logIndex: 5 },
      { blockNumber: 2n, logIndex: 0 },
    ]);
  });
});

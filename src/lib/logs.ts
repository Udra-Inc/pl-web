/** Most RPCs cap one eth_getLogs call at a block range (often 10,000 on free tiers). */
export const LOG_RANGE_BLOCKS = 10_000n;

/** Splits [from, to] (inclusive) into consecutive ranges of at most `step` blocks. */
export function blockRanges(from: bigint, to: bigint, step: bigint = LOG_RANGE_BLOCKS): [bigint, bigint][] {
  const ranges: [bigint, bigint][] = [];
  for (let start = from; start <= to; start += step) {
    const end = start + step - 1n;
    ranges.push([start, end < to ? end : to]);
  }
  return ranges;
}

/** Chain order: block number, then log index within the block. */
export function byChainOrder(
  a: { blockNumber: bigint; logIndex: number },
  b: { blockNumber: bigint; logIndex: number },
): number {
  if (a.blockNumber !== b.blockNumber) return a.blockNumber < b.blockNumber ? -1 : 1;
  return a.logIndex - b.logIndex;
}

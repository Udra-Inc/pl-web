/** A token bucket as the engine stores it (`Types.sol` Bucket). All amounts usd18. */
export type Bucket = {
  capacityUsd: bigint;
  ratePerSecondUsd: bigint;
  availableUsd: bigint;
  lastUpdate: bigint; // [seconds] unix time of the last write
};

export const SECONDS_PER_DAY = 86_400n;

/**
 * The bucket's balance at `timestamp`, exactly as `TokenBucket.availableAt` computes it on-chain (C13, D44):
 * capped at capacity, unchanged if no time passed or the rate is 0, full once `elapsed > missing / rate`,
 * else `available + elapsed × rate`. Keep this in step with the Solidity: the tests mirror its cases.
 */
export function availableAt(bucket: Bucket, timestamp: bigint): bigint {
  const capacity = bucket.capacityUsd;
  const available = bucket.availableUsd;
  if (available >= capacity) return capacity;
  if (timestamp <= bucket.lastUpdate || bucket.ratePerSecondUsd === 0n) return available;

  const elapsed = timestamp - bucket.lastUpdate;
  const missing = capacity - available;
  if (elapsed > missing / bucket.ratePerSecondUsd) return capacity;
  return available + elapsed * bucket.ratePerSecondUsd;
}

/** Refill per day, for display ("refills $X / day"). */
export function refillPerDay(bucket: Bucket): bigint {
  return bucket.ratePerSecondUsd * SECONDS_PER_DAY;
}

/** Share of the capacity still available, in basis points (0–10,000), for a progress bar. */
export function availableBps(bucket: Bucket, timestamp: bigint): number {
  const BPS = 10_000n;
  if (bucket.capacityUsd === 0n) return 0;
  return Number((availableAt(bucket, timestamp) * BPS) / bucket.capacityUsd);
}

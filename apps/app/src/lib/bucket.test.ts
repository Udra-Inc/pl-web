import { describe, expect, it } from "vitest";
import { availableAt, availableBps, refillPerDay, type Bucket } from "./bucket";

const USD = 10n ** 18n;
const T0 = 1_000_000n;

// $3,000 a day, refilling over 24 h: rate = 3,000 / 86,400 usd18 per second, rounded down like the deploy config
const RATE = (3_000n * USD) / 86_400n;
const base: Bucket = { capacityUsd: 3_000n * USD, ratePerSecondUsd: RATE, availableUsd: 1_000n * USD, lastUpdate: T0 };

describe("availableAt (mirrors TokenBucket.availableAt)", () => {
  it("caps at capacity when the stored balance is above it (capacity was lowered)", () => {
    expect(availableAt({ ...base, availableUsd: 5_000n * USD }, T0 + 1n)).toBe(base.capacityUsd);
  });

  it("returns the stored balance when no time has passed", () => {
    expect(availableAt(base, T0)).toBe(base.availableUsd);
    expect(availableAt(base, T0 - 1n)).toBe(base.availableUsd);
  });

  it("returns the stored balance when the rate is 0", () => {
    expect(availableAt({ ...base, ratePerSecondUsd: 0n }, T0 + 10_000n)).toBe(base.availableUsd);
  });

  it("adds elapsed × rate while not full", () => {
    expect(availableAt(base, T0 + 100n)).toBe(base.availableUsd + 100n * RATE);
  });

  it("boundary: at elapsed = missing / rate it is not yet capped; one second later it is full", () => {
    const missing = base.capacityUsd - base.availableUsd;
    const edge = missing / RATE;
    expect(availableAt(base, T0 + edge)).toBe(base.availableUsd + edge * RATE);
    expect(availableAt(base, T0 + edge + 1n)).toBe(base.capacityUsd);
  });

  it("never exceeds capacity after a long idle time", () => {
    expect(availableAt(base, T0 + 10n ** 12n)).toBe(base.capacityUsd);
  });
});

describe("display helpers", () => {
  it("refill per day is rate × 86,400", () => {
    expect(refillPerDay(base)).toBe(RATE * 86_400n);
  });

  it("availableBps: 1,000 of 3,000 → 3,333 bps; empty capacity → 0", () => {
    expect(availableBps(base, T0)).toBe(3_333);
    expect(availableBps({ ...base, capacityUsd: 0n, availableUsd: 0n }, T0)).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { currentPayees, isActive, type PayeeEvent } from "./payees";
import { roleId } from "@tpl/shared/format";
import { chainName, priceStatusLabel } from "@tpl/shared/policy";

const SEPOLIA = 16015286601757825753n;
const BASE = 10344971235874465080n;
const ALICE = "0x25174F6CC22e2FeF7951C25996282D91a25bF27f";
const BRUNO = "0x8CD5a274cc4134F84bb12DA6abeEC26E25C08c3E";
const ZERO_HASH = "0x0000000000000000000000000000000000000000000000000000000000000000";

const added = (chainSelector: bigint, payee: `0x${string}`, activatesAt: bigint): PayeeEvent => ({
  kind: "added",
  chainSelector,
  payee,
  activatesAt,
  labelHash: ZERO_HASH,
});

describe("currentPayees", () => {
  it("lists each added payee once per chain", () => {
    const rows = currentPayees([added(SEPOLIA, ALICE, 10n), added(BASE, BRUNO, 20n)]);
    expect(rows.map((r) => r.payee)).toEqual([ALICE, BRUNO]);
  });

  it("drops a removed payee", () => {
    const rows = currentPayees([added(SEPOLIA, ALICE, 10n), { kind: "removed", chainSelector: SEPOLIA, payee: ALICE }]);
    expect(rows).toEqual([]);
  });

  it("brings a payee back on re-add, with the new activation time", () => {
    const rows = currentPayees([
      added(SEPOLIA, ALICE, 10n),
      { kind: "removed", chainSelector: SEPOLIA, payee: ALICE },
      added(SEPOLIA, ALICE, 99n),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].activatesAt).toBe(99n);
  });

  it("treats the same address on two chains as two payees, and ignores address case", () => {
    const rows = currentPayees([
      added(SEPOLIA, ALICE, 10n),
      added(BASE, ALICE, 10n),
      { kind: "removed", chainSelector: SEPOLIA, payee: ALICE.toLowerCase() as `0x${string}` },
    ]);
    expect(rows.map((r) => chainName(r.chainSelector))).toEqual(["Base Sepolia"]);
  });
});

describe("isActive (activation delay boundary)", () => {
  const row = currentPayees([added(SEPOLIA, ALICE, 100n)])[0];
  it("is pending one second before, active at and after activatesAt", () => {
    expect(isActive(row, 99n)).toBe(false);
    expect(isActive(row, 100n)).toBe(true);
    expect(isActive(row, 101n)).toBe(true);
  });
});

describe("policy helpers", () => {
  it("labels PriceStatus by enum index, and unknown values plainly", () => {
    // Same order as `PriceStatus` in Types.sol
    expect([0, 1, 2, 3, 4].map(priceStatusLabel)).toEqual(["OK", "STALE", "INVALID", "UNSUPPORTED", "DEVIATED"]);
    expect(priceStatusLabel(7)).toBe("UNKNOWN (7)");
  });

  it("names the hub's chain selectors", () => {
    expect(chainName(SEPOLIA)).toBe("Sepolia");
    expect(chainName(1n)).toBe("chain 1");
  });

  it("encodes PAUSE_ALL like the engine's bytes32 constant", () => {
    expect(roleId("PAUSE_ALL")).toBe("0x50415553455f414c4c0000000000000000000000000000000000000000000000");
  });
});

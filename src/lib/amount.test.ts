import { describe, expect, it } from "vitest";
import { parseAmount } from "./amount";
import { decisionLabel, reasonLabel } from "./policy";
import { roleId } from "./format";

describe("parseAmount", () => {
  it("converts whole tokens to the smallest unit", () => {
    expect(parseAmount("500", 6)).toEqual({ ok: true, value: 500_000_000n });
    expect(parseAmount(" 0.5 ", 18)).toEqual({ ok: true, value: 500_000_000_000_000_000n });
  });

  it("boundary on decimals: exactly the token's decimals is fine, one more is refused", () => {
    expect(parseAmount("1.000001", 6)).toEqual({ ok: true, value: 1_000_001n });
    expect(parseAmount("1.0000001", 6)).toEqual({ ok: false, error: "At most 6 decimals for this token" });
  });

  it("refuses empty, zero, negative and malformed input", () => {
    expect(parseAmount("", 6).ok).toBe(false);
    expect(parseAmount("0", 6)).toEqual({ ok: false, error: "The amount must be more than 0" });
    expect(parseAmount("-1", 6).ok).toBe(false);
    expect(parseAmount("1,5", 6).ok).toBe(false);
    expect(parseAmount("1e6", 6).ok).toBe(false);
  });
});

describe("verdict labels", () => {
  it("decision by enum index", () => {
    expect([0, 1, 2].map(decisionLabel)).toEqual(["ALLOW", "NEEDS_APPROVAL", "DENY"]);
  });

  it("reason codes are readable bytes32 (trailing zero bytes dropped)", () => {
    expect(reasonLabel(roleId("OVER_TIER2"))).toBe("OVER_TIER2");
    expect(reasonLabel(`0x${"0".repeat(64)}`)).toBe("—");
  });
});

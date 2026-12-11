import { describe, expect, it } from "vitest";
import { formatToken, formatUsd18, roleId, shortAddress } from "./format";

const ONE_USD = 10n ** 18n;

describe("formatUsd18", () => {
  it("formats whole dollars with cents and separators", () => {
    expect(formatUsd18(100_000n * ONE_USD)).toBe("$100,000.00");
  });

  it("rounds to the nearest cent", () => {
    expect(formatUsd18(ONE_USD / 200n)).toBe("$0.01"); // $0.005
    expect(formatUsd18(ONE_USD / 1000n)).toBe("$0.00"); // $0.001
  });

  it("formats zero", () => {
    expect(formatUsd18(0n)).toBe("$0.00");
  });
});

describe("formatToken", () => {
  it("uses the token's decimals (USDC has 6)", () => {
    expect(formatToken(1_234_567_890n, 6)).toBe("1,234.5679");
  });
});

describe("shortAddress", () => {
  it("keeps the first 4 and last 4 hex digits", () => {
    expect(shortAddress("0xA8d23b1029D1a6d6780eF0A96C017C0617C0a3fF")).toBe("0xA8d2…a3fF");
  });
});

describe("roleId", () => {
  it("matches `cast format-bytes32-string OPERATOR`", () => {
    expect(roleId("OPERATOR")).toBe("0x4f50455241544f52000000000000000000000000000000000000000000000000");
  });
});

import { stringToHex, zeroHash } from "viem";
import { describe, expect, it } from "vitest";
import { headline, ruleRows, type RuleFacts, type Verdict } from "./rules";

const usd = (dollars: number) => BigInt(dollars) * 10n ** 18n;
const FACTS: RuleFacts = { payeeActive: true, price: { symbol: "USDC", usd18: usd(1), ok: true }, limitUsd: usd(2_000), budgetUsd: usd(2_664) };
const verdict = (decision: number, reason: string, dollars: number, approvalsRequired = 0): Verdict => ({
  decision,
  reason: reason ? stringToHex(reason, { size: 32 }) : zeroHash,
  usdValue: usd(dollars),
  approvalsRequired,
});
const states = (facts: RuleFacts, v: Verdict | undefined) => ruleRows(facts, v).map((row) => row.state);

describe("ruleRows", () => {
  it("waits until there is a payment", () => {
    expect(states({}, undefined)).toEqual(["Waiting", "Waiting", "Waiting", "Waiting"]);
  });

  it("passes every rule for a payment the engine accepts", () => {
    expect(states(FACTS, verdict(1, "", 150, 2))).toEqual(["Pass", "Pass", "Pass", "Pass"]);
  });

  it("blocks only the limit for a payment over it", () => {
    expect(states(FACTS, verdict(2, "OVER_ROLE_LIMIT", 2_500))).toEqual(["Pass", "Pass", "Blocked", "Pass"]);
  });

  it("follows the engine when a read says otherwise", () => {
    expect(states(FACTS, verdict(2, "OVER_BUCKET", 150))).toEqual(["Pass", "Pass", "Pass", "Blocked"]);
    expect(states(FACTS, verdict(2, "PAYEE_NOT_ALLOWED", 0))).toEqual(["Blocked", "Pass", "Waiting", "Waiting"]);
  });

  it("adds a row for a reason that has none", () => {
    const rows = ruleRows(FACTS, verdict(2, "HOOK_DENY", 150));
    expect(rows.at(-1)).toEqual({ rule: "Stopped by", detail: "HOOK_DENY", state: "Blocked" });
  });

  it("asks for a look at a price that isn't fresh, without blocking", () => {
    expect(states({ ...FACTS, price: { symbol: "ETH", usd18: usd(2_690), ok: false } }, verdict(1, "PRICE_UNAVAILABLE", 150, 2))[1]).toBe("Look");
  });
});

describe("headline", () => {
  it("says what happens next", () => {
    expect(headline(verdict(0, "", 50))).toBe("Allowed, no approval needed");
    expect(headline(verdict(1, "", 150, 2))).toBe("Two approvers must sign");
    expect(headline(verdict(2, "OVER_ROLE_LIMIT", 2_500))).toBe("Denied. Lower the amount");
    expect(headline(verdict(2, "FORBIDDEN_CALL", 0))).toBe("Denied by the treasury's rules");
  });

  it("counts down the signatures of a proposal", () => {
    expect(headline(verdict(1, "", 150, 2), 0)).toBe("Two signatures to go");
    expect(headline(verdict(1, "", 150, 2), 1)).toBe("One signature to go");
    expect(headline(verdict(1, "", 150, 2), 2)).toBe("Every signature is in");
  });
});

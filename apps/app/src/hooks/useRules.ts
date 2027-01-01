"use client";

import type { Hex } from "viem";
import { useReadContracts } from "wagmi";

import { useBudgets } from "@/hooks/useBudgets";
import { usePayees } from "@/hooks/usePayees";

import { isActive } from "@/lib/payees";
import { type Call, describePayments } from "@/lib/proposal";
import { type RuleFacts, type RuleRow, ruleRows, type Verdict } from "@/lib/rules";
import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { roleId } from "@tpl/shared/format";
import { HUB_SELECTOR, NATIVE_ETH, priceStatusLabel } from "@tpl/shared/policy";
import { tokenByAddress } from "@tpl/shared/tokens";

const min = (a: bigint, b: bigint) => (a < b ? a : b);

/** The rules behind the engine's verdict on one payment (D89): the same reads the dashboard makes. */
export function useRules(calls: Call[] | undefined, role: Hex, verdict: Verdict | undefined): RuleRow[] {
  const described = calls ? describePayments(calls) : [];
  const payment = described.length === 1 && described[0]!.kind !== "unknown" ? described[0]! : undefined;
  const token = !payment ? undefined : tokenByAddress(payment.kind === "eth" ? NATIVE_ETH : payment.token);
  const { payees, block } = usePayees();
  const { budgets } = useBudgets();
  const { data } = useReadContracts({
    allowFailure: false,
    query: { enabled: token !== undefined, refetchInterval: REFRESH_MS },
    contracts: [
      { ...ENGINE, functionName: "roleLimits", args: [role] },
      { ...ENGINE, functionName: "usdValue", args: [token?.address ?? NATIVE_ETH, 10n ** BigInt(token?.decimals ?? 0)] },
    ],
  });

  const facts: RuleFacts = {};
  const now = block.data?.timestamp;
  if (payment && payees.data && now !== undefined) {
    const [to, chain] = payment.kind === "payout" ? [payment.payee, payment.chainSelector] : [payment.to, HUB_SELECTOR];
    facts.payeeActive = payees.data.some((p) => p.chainSelector === chain && p.payee.toLowerCase() === to.toLowerCase() && isActive(p, now));
  }
  if (token && data) {
    const [limits, [usd18, status]] = data;
    facts.price = { symbol: token.symbol, usd18, ok: priceStatusLabel(status) === "OK" };
    facts.limitUsd = min(limits.tier2LimitUsd, limits.perTxCapUsd);
  }
  if (payment && budgets) {
    const own = role === roleId("AGENT") ? budgets.agent : budgets.operator;
    facts.budgetUsd = min(own.left, budgets.everyone.left);
  }
  return ruleRows(facts, verdict);
}

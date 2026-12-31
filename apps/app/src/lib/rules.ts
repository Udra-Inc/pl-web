import { formatUsd18 } from "@tpl/shared/format";
import { reasonLabel } from "@tpl/shared/policy";

/**
 * The engine answers once per payment: a decision and one reason. These rows explain that answer rule by rule, from
 * reads the app makes anyway (D89). The engine always wins: a rule it names is shown as blocked whatever the reads
 * say, and a reason without a row of its own gets one.
 */

export type Verdict = { decision: number; reason: `0x${string}`; usdValue: bigint; approvalsRequired: number };
export type RuleState = "Pass" | "Blocked" | "Look" | "Waiting";
export type RuleRow = { rule: string; detail: string; state: RuleState };

export type RuleFacts = {
  payeeActive?: boolean;
  price?: { symbol: string; usd18: bigint; ok: boolean };
  /** The most one payment of this role may be, with approvals. */
  limitUsd?: bigint;
  /** What the role's own budget and everyone's budget both still allow. */
  budgetUsd?: bigint;
};

const NEEDS_APPROVAL = 1;
const DENY = 2;

const RULE_OF_REASON: Record<string, string> = {
  PAYEE_NOT_ALLOWED: "Payee",
  PAYEE_NOT_ACTIVE: "Payee",
  PRICE_UNAVAILABLE: "Price",
  OVER_ROLE_LIMIT: "Payment limit",
  OVER_PER_TX: "Payment limit",
  OVER_HARD_CAP: "Payment limit",
  OVER_BUCKET: "Budget",
};

function under(value: bigint, limit: bigint | undefined): RuleState {
  if (limit === undefined || value === 0n) return "Waiting"; // the engine stopped before it priced the payment
  return value <= limit ? "Pass" : "Blocked";
}

export function ruleRows(facts: RuleFacts, verdict: Verdict | undefined): RuleRow[] {
  const { payeeActive, price, limitUsd, budgetUsd } = facts;
  const value = verdict?.usdValue ?? 0n;
  const rows: RuleRow[] = [
    { rule: "Payee", detail: payeeActive ? "approved" : "", state: payeeActive === undefined ? "Waiting" : payeeActive ? "Pass" : "Blocked" },
    {
      rule: "Price",
      detail: price ? `1 ${price.symbol} is ${formatUsd18(price.usd18)}` : "",
      state: !price ? "Waiting" : price.ok ? "Pass" : "Look",
    },
    { rule: "Payment limit", detail: limitUsd === undefined ? "" : `up to ${formatUsd18(limitUsd)}`, state: under(value, limitUsd) },
    { rule: "Budget", detail: budgetUsd === undefined ? "" : `${formatUsd18(budgetUsd)} available`, state: under(value, budgetUsd) },
  ];
  if (verdict?.decision !== DENY) return rows;

  const reason = reasonLabel(verdict.reason);
  const named = RULE_OF_REASON[reason];
  if (!named) return [...rows, { rule: "Stopped by", detail: reason, state: "Blocked" }];
  return rows.map((row) => (row.rule === named ? { ...row, state: "Blocked" } : row));
}

const DENIED: Record<string, string> = {
  PAYEE_NOT_ALLOWED: "Denied. This payee isn't approved",
  PAYEE_NOT_ACTIVE: "Denied. This payee isn't active yet",
  OVER_ROLE_LIMIT: "Denied. Lower the amount",
  OVER_PER_TX: "Denied. Lower the amount",
  OVER_HARD_CAP: "Denied. Lower the amount",
  OVER_BUCKET: "Denied. Not enough budget left",
  PAUSED: "Denied. Payments are paused",
  HOOK_DENY: "Denied by a compliance check",
};

const COUNT = ["No", "One", "Two", "Three", "Four", "Five"];
const count = (n: number) => COUNT[n] ?? String(n);

/** The answer in one line. `signed`: how many approvals this proposal already has; leave it out for a new payment. */
export function headline(verdict: Verdict, signed?: number): string {
  if (verdict.decision === DENY) return DENIED[reasonLabel(verdict.reason)] ?? "Denied by the treasury's rules";
  if (verdict.decision !== NEEDS_APPROVAL) return "Allowed, no approval needed";
  const needed = verdict.approvalsRequired;
  if (signed === undefined) return needed === 1 ? "One approver must sign" : `${count(needed)} approvers must sign`;
  const left = Math.max(0, needed - signed);
  if (left === 0) return "Every signature is in";
  return `${count(left)} signature${left === 1 ? "" : "s"} to go`;
}

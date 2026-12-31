"use client";

import type { Hex } from "viem";
import { Paws } from "@tpl/ui/molecules/Paws";
import { useRules } from "@/hooks/useRules";
import type { Call } from "@/lib/proposal";
import { headline, type RuleState, type Verdict } from "@/lib/rules";

const COLOR: Record<RuleState, string> = {
  Pass: "text-success",
  Blocked: "text-destructive",
  Look: "text-warning",
  Waiting: "text-muted-foreground",
};
const ANSWER = ["text-success", "text-foreground", "text-destructive"]; // ALLOW, NEEDS_APPROVAL, DENY

/** The right half of a payment: the engine's answer, the signatures it needs, and the rules behind it (D89). */
export function PaymentRules({
  calls,
  role,
  verdict,
  signed,
  empty,
}: {
  calls: Call[] | undefined;
  role: Hex;
  verdict: Verdict | undefined;
  signed?: number;
  empty: string;
}) {
  const rows = useRules(calls, role, verdict);
  return (
    <>
      <div className="grid gap-4 lg:pt-6" aria-live="polite">
        <p className={`text-2xl leading-snug font-semibold ${verdict ? ANSWER[verdict.decision] : "text-muted-foreground"}`}>
          {verdict ? headline(verdict, signed) : empty}
        </p>
        {verdict && verdict.approvalsRequired > 0 && <Paws signed={signed ?? 0} needed={verdict.approvalsRequired} />}
      </div>
      <div className="mt-auto">
        <h3 className="mb-2.5 text-sm text-muted-foreground">Rules checked</h3>
        <dl className="rows text-sm">
          {rows.map(({ rule, detail, state }) => (
            <div key={rule}>
              <dt>
                {rule} <span className="text-xs text-muted-foreground">{detail}</span>
              </dt>
              <dd className={COLOR[state]}>{state}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}

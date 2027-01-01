"use client";

import { type Budget, useBudgets, useSafeUsdc } from "@/hooks/useBudgets";

import { formatToken, formatUsd18 } from "@tpl/shared/format";

const USDC_DECIMALS = 6;
const SCALE = 1000;

function Ring({ label, budget, spend, color }: { label: string; budget: Budget; spend: bigint; color: string }) {
  const left = budget.left > spend ? budget.left - spend : 0n;
  const share = budget.capacity === 0n ? 0 : Number((left * BigInt(SCALE)) / budget.capacity);
  return (
    <div className="flex items-center gap-3.5">
      <svg viewBox="0 0 48 48" aria-hidden="true" className={`size-11 shrink-0 ${color}`}>
        <g fill="none" stroke="currentColor" strokeWidth="6" transform="rotate(-90 24 24)">
          <circle cx="24" cy="24" r="20" strokeOpacity="0.2" />
          <circle
            cx="24"
            cy="24"
            r="20"
            pathLength={SCALE}
            strokeDasharray={`${share} ${SCALE}`}
            className="transition-[stroke-dasharray] duration-500"
          />
        </g>
      </svg>
      <p className="grid gap-0.5 text-sm">
        <span className="text-xs text-muted-foreground">
          {label}, left{spend > 0n && " after this"}
        </span>
        {formatUsd18(left)} of {formatUsd18(budget.capacity)}
      </p>
    </div>
  );
}

/** The money behind a payment, kept small under it (D89). `spend`: what the payment above would use. */
export function BudgetStrip({ spend = 0n }: { spend?: bigint }) {
  const { budgets } = useBudgets();
  const safe = useSafeUsdc();
  return (
    <div className="grid min-h-11 gap-5 px-1 sm:grid-cols-3">
      <p className="grid content-center gap-0.5 text-sm">
        <span className="text-xs text-muted-foreground">In the Safe</span>
        {safe.data === undefined ? "…" : `${formatToken(safe.data, USDC_DECIMALS)} USDC`}
      </p>
      {budgets && <Ring label="Operators" budget={budgets.operator} spend={spend} color="text-primary" />}
      {budgets && <Ring label="Everyone" budget={budgets.everyone} spend={spend} color="text-everyone" />}
    </div>
  );
}

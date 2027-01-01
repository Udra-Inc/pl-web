"use client";

import { useReadContracts } from "wagmi";
import { useBudgets, useSafeUsdc, type Budget } from "@/hooks/useBudgets";
import { ENGINE, HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { formatToken, formatUsd18, roleId } from "@tpl/shared/format";
import { treasurySafeAddress } from "@tpl/shared/generated";
import { PAUSE_SCOPES } from "@tpl/shared/policy";
import { shortReason } from "@tpl/shared/errors";
import { Amount } from "@tpl/ui/atoms/Amount";
import { ErrorText } from "@tpl/ui/atoms/ErrorText";
import { Loading } from "@tpl/ui/atoms/Loading";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Half, SplitPanel } from "@tpl/ui/molecules/SplitPanel";

const SAFE = treasurySafeAddress[HUB_CHAIN_ID];
const USDC_DECIMALS = 6;
const SCOPE_NAME: Record<(typeof PAUSE_SCOPES)[number], string> = {
  PAUSE_ALL: "All payments",
  OPERATOR: "Operator payments",
  AGENT: "Agent payments",
};

/** What the Safe holds, whether payments run, and what may still be spent (W2, D89). The calico wakes up for a pause. */
export function TreasuryOverview() {
  const safe = useSafeUsdc();
  const { budgets, error: budgetsError } = useBudgets();
  const rules = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      { ...ENGINE, functionName: "hardCapUsd" },
      // One entry per PAUSE_SCOPES item, same order.
      { ...ENGINE, functionName: "isPaused", args: [roleId(PAUSE_SCOPES[0])] },
      { ...ENGINE, functionName: "isPaused", args: [roleId(PAUSE_SCOPES[1])] },
      { ...ENGINE, functionName: "isPaused", args: [roleId(PAUSE_SCOPES[2])] },
    ],
  });
  const error = safe.error ?? rules.error ?? budgetsError;
  const [hardCap, ...paused] = rules.data ?? [];
  const stopped = PAUSE_SCOPES.filter((_, i) => paused[i]);

  return (
    <SplitPanel awake={stopped.length > 0}>
      <Half className="justify-center">
        <h2 className="text-muted-foreground" title={SAFE}>
          In the Safe <AddressLink address={SAFE} />
        </h2>
        {error ? (
          <ErrorText className="text-sm">Could not read the contracts: {shortReason(error)}</ErrorText>
        ) : safe.data === undefined ? (
          <Loading label="Reading the chain…" />
        ) : (
          <Amount value={formatToken(safe.data, USDC_DECIMALS)} unit="USDC" />
        )}
        {rules.data && hardCap !== undefined && (
          <p className="leading-relaxed">
            {stopped.length === 0 ? (
              <span className="font-medium text-success">All payments running.</span>
            ) : (
              <span className="font-medium text-destructive">Paused: {stopped.map((scope) => SCOPE_NAME[scope]).join(", ")}.</span>
            )}{" "}
            No single payment can be more than {formatUsd18(hardCap)}, whoever signs it.
          </p>
        )}
      </Half>
      <Half className="justify-center">
        <h2 className="text-muted-foreground">Left to spend</h2>
        {budgets ? (
          <>
            <Bar label="Operators" budget={budgets.operator} color="bg-primary" />
            <Bar label="Agents" budget={budgets.agent} color="bg-primary" />
            <Bar label="Everyone together" budget={budgets.everyone} color="bg-everyone" />
            <p className="text-xs text-muted-foreground">Budgets refill a little every second.</p>
          </>
        ) : (
          !error && <Loading label="Reading the budgets…" />
        )}
      </Half>
    </SplitPanel>
  );
}

function Bar({ label, budget, color }: { label: string; budget: Budget; color: string }) {
  const percent = budget.capacity === 0n ? 0 : Number((budget.left * 1000n) / budget.capacity) / 10;
  return (
    <div className="grid gap-2 text-sm">
      <p className="flex flex-wrap justify-between gap-x-3">
        {label}
        <span>
          {formatUsd18(budget.left)} <span className="text-muted-foreground">of {formatUsd18(budget.capacity)}</span>
        </span>
      </p>
      <div className="h-2 overflow-hidden rounded bg-white/10">
        <div className={`h-full rounded transition-[width] duration-500 ${color}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

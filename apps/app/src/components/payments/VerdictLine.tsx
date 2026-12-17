import { formatUsd18 } from "@tpl/shared/format";
import { decisionLabel, reasonLabel } from "@tpl/shared/policy";

const DENY = 2;

type Verdict = { decision: number; reason: `0x${string}`; usdValue: bigint; approvalsRequired: number };

/** The engine's verdict in one line: decision, value, approvals needed, reason. */
export function VerdictLine({ verdict }: { verdict: Verdict }) {
  const color = verdict.decision === DENY ? "text-red-600" : "";
  return (
    <p className={`text-sm ${color}`}>
      Engine says <strong>{decisionLabel(verdict.decision)}</strong> · value {formatUsd18(verdict.usdValue)}
      {verdict.approvalsRequired > 0 && <> · needs {verdict.approvalsRequired} approvals</>} · reason{" "}
      <span className="font-mono">{reasonLabel(verdict.reason)}</span>
    </p>
  );
}

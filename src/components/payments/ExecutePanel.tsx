"use client";

import { useState } from "react";
import { usePublicClient, useWriteContract } from "wagmi";
import { Card } from "@/components/Card";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { VerdictLine } from "@/components/payments/VerdictLine";
import { paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@/contracts/generated";
import { useVerdict } from "@/hooks/useVerdict";
import { HUB_CHAIN_ID } from "@/lib/contracts";
import { shortAddress } from "@/lib/format";
import {
  checkProposalPackage,
  parseApprovalList,
  parseProposalPackage,
  sortApprovals,
  type ApprovalPackage,
  type ProposalPackage,
  type SignedApproval,
} from "@/lib/proposal";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];
const TRUSTED = { module: MODULE, chainId: HUB_CHAIN_ID, safe: treasurySafeAddress[HUB_CHAIN_ID] };
const ETHERSCAN_TX = "https://sepolia.etherscan.io/tx/";

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Step 3: anyone pastes the proposal + the approvals and executes; the module and the guard check everything again (W3). */
export function ExecutePanel() {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();

  const [proposalText, setProposalText] = useState("");
  const [approvalsText, setApprovalsText] = useState("");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  let pkg: ProposalPackage | undefined;
  let approvals: ApprovalPackage[] = [];
  const problems: string[] = [];
  if (proposalText.trim() !== "") {
    try {
      pkg = parseProposalPackage(proposalText);
      problems.push(...checkProposalPackage(pkg, TRUSTED));
    } catch (e) {
      problems.push(`Proposal: ${errorText(e)}`);
    }
  }
  try {
    approvals = parseApprovalList(approvalsText);
  } catch (e) {
    problems.push(`Approvals: ${errorText(e)}`);
  }
  const matching: SignedApproval[] = pkg
    ? approvals.map((a) => a.signed).filter((s) => s.approval.proposalId === pkg.proposalId && s.approval.intentHash === pkg.proposal.intentHash)
    : [];
  if (pkg && matching.length < approvals.length) problems.push(`${approvals.length - matching.length} approval(s) are for another proposal`);
  let sorted: SignedApproval[] = [];
  try {
    sorted = sortApprovals(matching);
  } catch (e) {
    problems.push(errorText(e));
  }

  const verdict = useVerdict(pkg?.calls, pkg?.proposal.role ?? `0x${"0".repeat(64)}`, pkg?.proposal.proposer);
  const needed = verdict.data?.approvalsRequired ?? 0;
  const enough = sorted.length >= needed;

  async function execute() {
    if (!pkg || !client) return;
    setBusy(true);
    setError(null);
    setTxHash(null);
    try {
      const hash = await writeContract.mutateAsync({
        address: MODULE,
        abi: paymentModuleAbi,
        chainId: HUB_CHAIN_ID,
        functionName: "execute",
        args: [pkg.proposalId, pkg.calls, sorted],
      });
      setTxHash(hash);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("execute reverted: nothing was paid");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="3 · Execute" note="anyone">
      <div className="grid gap-3 text-sm">
        <label className="grid gap-1">
          <span className="opacity-70">Paste the proposal package</span>
          <textarea className="rounded-md border border-black/15 p-2 font-mono text-xs dark:border-white/20" rows={4} value={proposalText} onChange={(e) => setProposalText(e.target.value)} />
        </label>
        <label className="grid gap-1">
          <span className="opacity-70">Paste the approval packages (separate them with a blank line)</span>
          <textarea className="rounded-md border border-black/15 p-2 font-mono text-xs dark:border-white/20" rows={6} value={approvalsText} onChange={(e) => setApprovalsText(e.target.value)} />
        </label>
        {pkg && <PaymentSummary calls={pkg.calls} />}
        {verdict.data && <VerdictLine verdict={verdict.data} />}
        {pkg && (
          <p>
            Approvals: {sorted.length} of {needed} needed
            {sorted.length > 0 && <> ({sorted.map((s) => shortAddress(s.approval.approver)).join(", ")})</>}
          </p>
        )}
        {problems.length > 0 && (
          <ul className="list-disc pl-5 text-red-600">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <button className="w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50" disabled={!pkg || problems.length > 0 || !enough || busy} onClick={execute}>
          {busy ? "Executing…" : "Execute payment"}
        </button>
        {txHash && (
          <a className="underline" href={`${ETHERSCAN_TX}${txHash}`}>
            Transaction {shortAddress(txHash)} on Etherscan
          </a>
        )}
        {error && <p className="text-red-600">{error}</p>}
      </div>
    </Card>
  );
}

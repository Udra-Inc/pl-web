"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { PublicClient } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { Card } from "@/components/Card";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { VerdictLine } from "@/components/payments/VerdictLine";
import { ccipAdapterAddress, paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { readPayoutChecks, usePayoutChecks } from "@/hooks/usePayoutChecks";
import { PAYOUTS_KEY } from "@/hooks/usePayouts";
import { nowSeconds, useStoredProposal } from "@/hooks/useStoredProposal";
import { useVerdict } from "@/hooks/useVerdict";
import { api, OPEN_PROPOSALS_KEY } from "@/lib/api";
import { explorerTx, HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortAddress } from "@tpl/shared/format";
import { withGasMargin } from "@/lib/gas";
import { payoutsIn, routeProblem } from "@/lib/payouts";
import { badSigners, chainProblems } from "@/lib/proposalChecks";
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
const TRUSTED = { module: MODULE, chainId: HUB_CHAIN_ID, safe: treasurySafeAddress[HUB_CHAIN_ID], adapter: ccipAdapterAddress[HUB_CHAIN_ID] };

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Step 3: anyone loads the proposal + its approvals (picked from Open proposals, or pasted) and executes; the module
 * and the guard check everything again (W3, B1b).
 */
export function ExecutePanel({ initialProposal = "", initialApprovals = "" }: { initialProposal?: string; initialApprovals?: string }) {
  const { address } = useConnection();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const queryClient = useQueryClient();

  const [proposalText, setProposalText] = useState(initialProposal);
  const [approvalsText, setApprovalsText] = useState(initialApprovals);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  let pkg: ProposalPackage | undefined;
  let approvals: ApprovalPackage[] = [];
  const problems: string[] = [];
  if (proposalText.trim() !== "") {
    try {
      pkg = parseProposalPackage(proposalText);
      problems.push(...checkProposalPackage(pkg, TRUSTED), ...payoutsIn(pkg.calls).flatMap((payout) => routeProblem(payout) ?? []));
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

  // W11c: the CCIP fee and the lane, on both chains; only for a package that is fine by itself
  const payouts = problems.length === 0 ? payoutsIn(pkg?.calls) : [];
  const checks = usePayoutChecks(payouts);
  const payoutReady = payouts.length === 0 || checks.data?.problems.length === 0;

  // W3a: the module's record (executed, cancelled, expired) and each approval's real signer, before any transaction.
  const stored = useStoredProposal(pkg?.proposalId);
  if (pkg && stored.data) problems.push(...chainProblems(stored.data, pkg, nowSeconds()));
  const signers = useQuery({
    queryKey: ["approval-signers", MODULE, HUB_CHAIN_ID, pkg?.proposalId, approvalsText],
    queryFn: () => badSigners(MODULE, HUB_CHAIN_ID, sorted),
    enabled: sorted.length > 0,
  });
  for (const approver of signers.data ?? []) {
    problems.push(`The approval from ${shortAddress(approver)} doesn't match its signature (edited, or signed by someone else): remove it`);
  }
  const checking = Boolean(pkg && (stored.isPending || (sorted.length > 0 && signers.isPending)));

  const verdict = useVerdict(pkg?.calls, pkg?.proposal.role ?? `0x${"0".repeat(64)}`, pkg?.proposal.proposer);
  const needed = verdict.data?.approvalsRequired ?? 0;
  const enough = sorted.length >= needed;

  async function execute() {
    if (!pkg || !client) return;
    setBusy(true);
    setError(null);
    setTxHash(null);
    try {
      const fresh = (await stored.refetch()).data;
      const blocked = fresh ? chainProblems(fresh, pkg, nowSeconds()) : ["Could not read the proposal on-chain"];
      if (blocked.length > 0) throw new Error(blocked.join("; "));
      const call = {
        address: MODULE,
        abi: paymentModuleAbi,
        functionName: "execute",
        args: [pkg.proposalId, pkg.calls, sorted],
      } as const;
      if (payouts.length > 0) {
        const now = await readPayoutChecks(client as PublicClient, payouts);
        if (now.problems.length > 0) throw new Error(now.problems.join("; "));
      }
      const gas = withGasMargin(await client.estimateContractGas({ ...call, account: address })); // also fails here, for free, if it would revert
      const hash = await writeContract.mutateAsync({ ...call, chainId: HUB_CHAIN_ID, gas });
      setTxHash(hash);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("execute reverted: nothing was paid");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: OPEN_PROPOSALS_KEY }), // the service drops it from the list
        payouts.length > 0 && queryClient.invalidateQueries({ queryKey: PAYOUTS_KEY }), // and it shows as sent to Base
      ]);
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
          <span className="opacity-70">{api ? "Proposal package (filled by Review under Open proposals, or pasted)" : "Paste the proposal package"}</span>
          <textarea className="rounded-md border border-black/15 p-2 font-mono text-xs dark:border-white/20" rows={4} value={proposalText} onChange={(e) => setProposalText(e.target.value)} />
        </label>
        <label className="grid gap-1">
          <span className="opacity-70">{api ? "Approval packages (filled with the saved approvals, or pasted; a blank line between them)" : "Paste the approval packages (separate them with a blank line)"}</span>
          <textarea className="rounded-md border border-black/15 p-2 font-mono text-xs dark:border-white/20" rows={6} value={approvalsText} onChange={(e) => setApprovalsText(e.target.value)} />
        </label>
        {pkg && <PaymentSummary calls={pkg.calls} />}
        {verdict.data && <VerdictLine verdict={verdict.data} />}
        {payouts.length > 0 && <PayoutNotes problems={checks.data?.problems} warnings={checks.data?.warnings} error={checks.error} />}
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
        <button className="w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50" disabled={!pkg || problems.length > 0 || !enough || busy || checking || !payoutReady} onClick={execute}>
          {busy ? "Executing…" : checking ? "Checking…" : "Execute payment"}
        </button>
        {txHash &&
          (explorerTx(txHash) ? (
            <a className="underline" href={explorerTx(txHash)}>
              Transaction {shortAddress(txHash)} on Etherscan
            </a>
          ) : (
            <p>Transaction {shortAddress(txHash)}</p>
          ))}
        {error && <p className="text-red-600">{error}</p>}
      </div>
    </Card>
  );
}

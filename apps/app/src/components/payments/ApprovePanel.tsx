"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getAddress } from "viem";
import { useConnection, useSignTypedData } from "wagmi";
import { Card } from "@/components/Card";
import { CopyBox } from "@/components/payments/CopyBox";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { VerdictLine } from "@/components/payments/VerdictLine";
import { ccipAdapterAddress, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { useMyRoles } from "@/hooks/useMyRoles";
import { nowSeconds, useStoredProposal } from "@/hooks/useStoredProposal";
import { usePayoutChecks } from "@/hooks/usePayoutChecks";
import { useVerdict } from "@/hooks/useVerdict";
import { api, ApiError, OPEN_PROPOSALS_KEY } from "@/lib/api";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { payoutsIn, routeProblem } from "@/lib/payouts";
import { chainProblems } from "@/lib/proposalChecks";
import {
  approvalPackage,
  approvalTypedData,
  checkProposalPackage,
  parseProposalPackage,
  randomNonce,
  toJson,
  type Approval,
  type ProposalPackage,
} from "@/lib/proposal";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];
const TRUSTED = { module: MODULE, chainId: HUB_CHAIN_ID, safe: treasurySafeAddress[HUB_CHAIN_ID], adapter: ccipAdapterAddress[HUB_CHAIN_ID] };

/**
 * Step 2: an APPROVER picks a proposal from the list (or pastes its package), checks it, and signs an EIP-712
 * Approval (W3); the approval goes to the signature service, with the copy box as the way around it (B1b).
 * The wallet only shows hashes, so this panel checks the package against the app's own module, chain and Safe,
 * and against the proposal stored on-chain, before it offers to sign.
 */
export function ApprovePanel({ initialProposal = "" }: { initialProposal?: string }) {
  const { address } = useConnection();
  const { roles } = useMyRoles(address);
  const signTypedData = useSignTypedData();
  const queryClient = useQueryClient();

  const [text, setText] = useState(initialProposal);
  const [approvalJson, setApprovalJson] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  let pkg: ProposalPackage | undefined;
  let parseError: string | null = null;
  if (text.trim() !== "") {
    try {
      pkg = parseProposalPackage(text);
    } catch (e) {
      parseError = e instanceof Error ? e.message : String(e);
    }
  }
  const payouts = payoutsIn(pkg?.calls);
  const problems = pkg ? [...checkProposalPackage(pkg, TRUSTED), ...payouts.flatMap((payout) => routeProblem(payout) ?? [])] : [];

  const stored = useStoredProposal(pkg?.proposalId);
  const verdict = useVerdict(pkg?.calls, pkg?.proposal.role ?? `0x${"0".repeat(64)}`, pkg?.proposal.proposer);

  // Only shown: a paused lane or a high fee stops the execution, not the approval, and may be over by then
  const checks = usePayoutChecks(problems.length === 0 ? payouts : []);

  const onChain = pkg && stored.data ? chainProblems(stored.data, pkg, nowSeconds()) : [];
  const whoProblems: string[] = [];
  if (pkg && address) {
    if (roles && !roles.approver) whoProblems.push("This wallet is not an APPROVER member");
    if (roles?.agent) whoProblems.push("AGENT members can't approve (C36)");
    if (getAddress(address) === getAddress(pkg.proposal.proposer)) whoProblems.push("The proposer can't approve their own proposal");
  }
  const allProblems = [...problems, ...onChain, ...whoProblems];
  const canSign = Boolean(pkg && address && stored.data && allProblems.length === 0);

  async function approve() {
    if (!pkg || !address) return;
    setError(null);
    setSaved(null);
    try {
      // Re-read the module right before signing: the list or another tab may be a block behind (W3a).
      const fresh = (await stored.refetch()).data;
      const blocked = fresh ? chainProblems(fresh, pkg, nowSeconds()) : ["Could not read the proposal on-chain"];
      if (blocked.length > 0) throw new Error(blocked.join("; "));
      const approval: Approval = {
        proposalId: pkg.proposalId,
        intentHash: pkg.proposal.intentHash,
        approver: address,
        nonce: randomNonce(),
        deadline: pkg.proposal.deadline, // an approval dies with its proposal anyway (C39)
      };
      const signature = await signTypedData.mutateAsync(approvalTypedData(MODULE, HUB_CHAIN_ID, approval));
      const signed = approvalPackage({ approval, signature });
      setApprovalJson(toJson(signed));
      if (api) {
        try {
          await api.postApproval(pkg.proposalId, signed);
          setSaved("Approval saved: whoever executes sees it with the proposal.");
        } catch (e) {
          if (e instanceof ApiError && e.status === 409) setSaved("This wallet's approval was already saved.");
          else throw e;
        }
        await queryClient.invalidateQueries({ queryKey: OPEN_PROPOSALS_KEY });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Card title="2 · Approve" note="APPROVER">
      <div className="grid gap-3 text-sm">
        <label className="grid gap-1">
          <span className="opacity-70">{api ? "Pick one under Open proposals, or paste a proposal package" : "Paste the proposal package"}</span>
          <textarea className="rounded-md border border-black/15 p-2 font-mono text-xs dark:border-white/20" rows={6} value={text} onChange={(e) => { setText(e.target.value); setApprovalJson(null); }} />
        </label>
        {parseError && <p className="text-red-600">{parseError}</p>}
        {pkg && (
          <>
            <PaymentSummary calls={pkg.calls} />
            {verdict.data && <VerdictLine verdict={verdict.data} />}
            <PayoutNotes warnings={[...(checks.data?.problems ?? []), ...(checks.data?.warnings ?? [])]} />
            {stored.error && <p className="text-red-600">Could not read the proposal: {stored.error.message}</p>}
            {allProblems.length > 0 && (
              <ul className="list-disc pl-5 text-red-600">
                {allProblems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
            {!address && <p>Connect an APPROVER wallet to sign.</p>}
            <button className="w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50" disabled={!canSign || signTypedData.isPending} onClick={approve}>
              {signTypedData.isPending ? "Waiting for your wallet…" : "I checked the payment: sign approval"}
            </button>
          </>
        )}
        {saved && <p className="text-green-700 dark:text-green-400">{saved}</p>}
        {error && <p className="text-red-600">{error}</p>}
        {approvalJson &&
          (api && !error ? (
            <details>
              <summary className="cursor-pointer opacity-70">Or copy the approval by hand</summary>
              <CopyBox label="Approval package" text={approvalJson} />
            </details>
          ) : (
            <CopyBox label="Approval package: send it to whoever executes" text={approvalJson} />
          ))}
      </div>
    </Card>
  );
}

"use client";

import { useState } from "react";
import { getAddress } from "viem";
import { useConnection, useReadContract, useSignTypedData } from "wagmi";
import { Card } from "@/components/Card";
import { CopyBox } from "@/components/payments/CopyBox";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { VerdictLine } from "@/components/payments/VerdictLine";
import { paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@/contracts/generated";
import { useMyRoles } from "@/hooks/useMyRoles";
import { useVerdict } from "@/hooks/useVerdict";
import { HUB_CHAIN_ID } from "@/lib/contracts";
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
const TRUSTED = { module: MODULE, chainId: HUB_CHAIN_ID, safe: treasurySafeAddress[HUB_CHAIN_ID] };
const STATUS_OPEN = 1;

/**
 * Step 2: an APPROVER pastes the proposal package, checks it, and signs an EIP-712 Approval (W3).
 * The wallet only shows hashes, so this panel checks the package against the app's own module, chain and Safe,
 * and against the proposal stored on-chain, before it offers to sign.
 */
export function ApprovePanel() {
  const { address } = useConnection();
  const { roles } = useMyRoles(address);
  const signTypedData = useSignTypedData();

  const [text, setText] = useState("");
  const [approvalJson, setApprovalJson] = useState<string | null>(null);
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
  const problems = pkg ? checkProposalPackage(pkg, TRUSTED) : [];

  const stored = useReadContract({
    address: MODULE,
    abi: paymentModuleAbi,
    chainId: HUB_CHAIN_ID,
    functionName: "getProposal",
    args: [pkg?.proposalId ?? `0x${"0".repeat(64)}`],
    query: { enabled: Boolean(pkg) },
  });
  const verdict = useVerdict(pkg?.calls, pkg?.proposal.role ?? `0x${"0".repeat(64)}`, pkg?.proposal.proposer);

  const chainProblems: string[] = [];
  if (pkg && stored.data) {
    if (stored.data.status !== STATUS_OPEN) chainProblems.push("The proposal is not open on-chain (unknown, executed or cancelled)");
    if (stored.data.intentHash !== pkg.proposal.intentHash) chainProblems.push("The stored proposal is for different calls");
  }
  const whoProblems: string[] = [];
  if (pkg && address) {
    if (roles && !roles.approver) whoProblems.push("This wallet is not an APPROVER member");
    if (roles?.agent) whoProblems.push("AGENT members can't approve (C36)");
    if (getAddress(address) === getAddress(pkg.proposal.proposer)) whoProblems.push("The proposer can't approve their own proposal");
  }
  const allProblems = [...problems, ...chainProblems, ...whoProblems];
  const canSign = Boolean(pkg && address && stored.data && allProblems.length === 0);

  async function approve() {
    if (!pkg || !address) return;
    setError(null);
    try {
      const approval: Approval = {
        proposalId: pkg.proposalId,
        intentHash: pkg.proposal.intentHash,
        approver: address,
        nonce: randomNonce(),
        deadline: pkg.proposal.deadline, // an approval dies with its proposal anyway (C39)
      };
      const signature = await signTypedData.mutateAsync(approvalTypedData(MODULE, HUB_CHAIN_ID, approval));
      setApprovalJson(toJson(approvalPackage({ approval, signature })));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Card title="2 · Approve" note="APPROVER">
      <div className="grid gap-3 text-sm">
        <label className="grid gap-1">
          <span className="opacity-70">Paste the proposal package</span>
          <textarea className="rounded-md border border-black/15 p-2 font-mono text-xs dark:border-white/20" rows={6} value={text} onChange={(e) => { setText(e.target.value); setApprovalJson(null); }} />
        </label>
        {parseError && <p className="text-red-600">{parseError}</p>}
        {pkg && (
          <>
            <PaymentSummary calls={pkg.calls} />
            {verdict.data && <VerdictLine verdict={verdict.data} />}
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
        {error && <p className="text-red-600">{error}</p>}
        {approvalJson && <CopyBox label="Approval package: send it to whoever executes" text={approvalJson} />}
      </div>
    </Card>
  );
}

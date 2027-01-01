"use client";

import { useQuery } from "@tanstack/react-query";

import { usePayoutChecks } from "@/hooks/usePayoutChecks";
import { nowSeconds, useStoredProposal } from "@/hooks/useStoredProposal";
import { useVerdict } from "@/hooks/useVerdict";

import { payoutsIn, routeProblem } from "@/lib/payouts";
import {
  type ApprovalPackage,
  checkProposalPackage,
  parseApprovalList,
  parseProposalPackage,
  type ProposalPackage,
  type SignedApproval,
  sortApprovals,
} from "@/lib/proposal";
import { badSigners, chainProblems, TRUSTED } from "@/lib/proposalChecks";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortAddress } from "@tpl/shared/format";
import { paymentModuleAddress } from "@tpl/shared/generated";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Everything to know about a pasted or picked proposal and its approvals before executing it: what is wrong with them,
 * what the chain says about them, and whether there are enough approvals (W3a, W11c). Reads only.
 */
export function usePackageToExecute(proposalText: string, approvalsText: string) {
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

  return { pkg, sorted, problems, payouts, checks, payoutReady, stored, checking, verdict, needed, enough };
}

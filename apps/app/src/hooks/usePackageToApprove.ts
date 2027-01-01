"use client";

import { type Address, getAddress } from "viem";

import { useMyRoles } from "@/hooks/useMyRoles";
import { usePayoutChecks } from "@/hooks/usePayoutChecks";
import { nowSeconds, useStoredProposal } from "@/hooks/useStoredProposal";
import { useVerdict } from "@/hooks/useVerdict";

import { payoutsIn, routeProblem } from "@/lib/payouts";
import { checkProposalPackage, parseProposalPackage, type ProposalPackage } from "@/lib/proposal";
import { chainProblems, TRUSTED } from "@/lib/proposalChecks";

const NO_ROLE = `0x${"0".repeat(64)}` as const;

/**
 * What this wallet should know before it signs a pasted or picked proposal: what is wrong with the package, what the
 * chain says about it, and whether this wallet may approve it at all. Reads only.
 */
export function usePackageToApprove(text: string, address: Address | undefined) {
  const { roles } = useMyRoles(address);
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
  const verdict = useVerdict(pkg?.calls, pkg?.proposal.role ?? NO_ROLE, pkg?.proposal.proposer);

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

  return { pkg, parseError, stored, verdict, checks, allProblems, canSign };
}

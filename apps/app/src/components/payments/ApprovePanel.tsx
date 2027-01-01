"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { getAddress, type Address } from "viem";
import { useConnection, useSignTypedData } from "wagmi";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Cat } from "@tpl/ui/atoms/Cat";
import { useToast } from "@tpl/ui/molecules/Toasts";
import { CopyBox } from "@/components/payments/CopyBox";
import { PasteBox } from "@/components/payments/PasteBox";
import { PaymentRules } from "@/components/payments/PaymentRules";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { ccipAdapterAddress, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { useMyRoles } from "@/hooks/useMyRoles";
import { nowSeconds, useStoredProposal } from "@/hooks/useStoredProposal";
import { usePayoutChecks } from "@/hooks/usePayoutChecks";
import { useVerdict } from "@/hooks/useVerdict";
import { api, ApiError, OPEN_PROPOSALS_KEY } from "@/lib/api";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { payoutsIn, routeProblem } from "@/lib/payouts";
import { singlePayment } from "@/lib/payment";
import { chainProblems } from "@/lib/proposalChecks";
import { shortReason } from "@/lib/logScan";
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
const NO_ROLE = `0x${"0".repeat(64)}` as const;
const TRUSTED = { module: MODULE, chainId: HUB_CHAIN_ID, safe: treasurySafeAddress[HUB_CHAIN_ID], adapter: ccipAdapterAddress[HUB_CHAIN_ID] };

/**
 * Step 2: an APPROVER picks a proposal from the list (or pastes its package), checks it, and signs an EIP-712
 * Approval (W3); the approval goes to the signature service, with the copy box as the way around it (B1b).
 * The wallet only shows hashes, so this panel checks the package against the app's own module, chain and Safe,
 * and against the proposal stored on-chain, before it offers to sign.
 */
export function ApprovePanel({
  initialProposal = "",
  signers,
  onApproved,
}: {
  initialProposal?: string;
  /** Who has approved the proposal from the list already; unknown for a pasted one. */
  signers?: Address[];
  onApproved: () => void;
}) {
  const { address } = useConnection();
  const { roles } = useMyRoles(address);
  const signTypedData = useSignTypedData();
  const queryClient = useQueryClient();

  const [text, setText] = useState(initialProposal);
  const startToast = useToast();
  const [busy, setBusy] = useState(false); // from the check before the wallet opens until the approval is saved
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

  async function approve() {
    if (!pkg || !address) return;
    setError(null);
    setSaved(null);
    setBusy(true);
    const progress = startToast();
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
        progress.update("Signed. Sharing it with the team.");
        try {
          await api.postApproval(pkg.proposalId, signed);
          setSaved("Approval saved: whoever executes sees it with the proposal.");
        } catch (e) {
          if (e instanceof ApiError && e.status === 409) setSaved("This wallet's approval was already saved.");
          else throw e;
        }
        await queryClient.invalidateQueries({ queryKey: OPEN_PROPOSALS_KEY });
      }
      setText(""); // done with this one; the result below stays
      onApproved();
      progress.done("Your signature is in.");
    } catch (e) {
      setError(shortReason(e));
      progress.fail("The approval was not saved.");
    } finally {
      setBusy(false);
    }
  }

  const payment = pkg ? singlePayment(pkg.calls) : undefined;
  const known = text === initialProposal ? signers : undefined;
  return (
    <section className="split with-cat">
      <Cat awake={allProblems.length > 0} />
      <div className="half text-sm">
        <h2 className="text-base text-muted-foreground">Review payment</h2>
        {payment && (
          <p className="flex flex-wrap items-baseline gap-x-4" aria-hidden="true">
            <strong className="amount">{payment.amount}</strong>
            <span className="text-2xl font-medium text-muted-foreground">{payment.symbol}</span>
          </p>
        )}
        {pkg && (
          <>
            <PaymentSummary calls={pkg.calls} />
            <PayoutNotes warnings={[...(checks.data?.problems ?? []), ...(checks.data?.warnings ?? [])]} />
            {stored.error && <p className="text-destructive">Could not read the proposal: {shortReason(stored.error)}</p>}
            {allProblems.length > 0 && (
              <ul className="list-disc pl-5 text-destructive">
                {allProblems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
            {!address && <p>Connect an APPROVER wallet to sign.</p>}
          </>
        )}
        {!pkg && !saved && <p className="text-muted-foreground">Choose Review on a payment under Open proposals.</p>}
        {parseError && <p className="text-destructive">{parseError}</p>}
        {saved && <p className="result-ok">{saved}</p>}
        {error && <p className="text-destructive">{error}</p>}
        {approvalJson &&
          (api && !error ? (
            <details>
              <summary className="w-fit text-muted-foreground hover:text-foreground">Or copy the approval by hand</summary>
              <CopyBox label="Approval package" text={approvalJson} />
            </details>
          ) : (
            <CopyBox label="Approval package: send it to whoever executes" text={approvalJson} />
          ))}
        <div className="mt-auto grid gap-5">
          {pkg && (
            <div className="flex flex-wrap gap-3">
              <button className="btn btn-main" aria-busy={busy} disabled={!canSign || busy} onClick={approve}>
                {busy ? "Waiting for your wallet…" : "I checked it: sign"}
              </button>
              <button
                className="btn-quiet px-5"
                disabled={busy}
                onClick={() => {
                  setText("");
                  setApprovalJson(null);
                  setError(null);
                }}
              >
                Clear
              </button>
            </div>
          )}
          <PasteBox>
            <label className="grid gap-1">
              <span className="text-muted-foreground">Proposal package</span>
              <textarea
                className="field font-mono text-xs"
                rows={6}
                disabled={busy}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setApprovalJson(null);
                  setSaved(null);
                  setError(null);
                }}
              />
            </label>
          </PasteBox>
        </div>
      </div>
      <div className="half">
        <PaymentRules
          calls={pkg?.calls}
          role={pkg?.proposal.role ?? NO_ROLE}
          verdict={pkg && verdict.data}
          signed={known?.length}
          empty="Nothing to sign yet"
        />
        {known && known.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Signed by{" "}
            {known.map((approver, i) => (
              <Fragment key={approver}>
                {i > 0 && ", "}
                <AddressLink address={approver} />
              </Fragment>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}

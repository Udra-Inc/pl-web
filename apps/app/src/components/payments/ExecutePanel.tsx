"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { parseEventLogs, type Hex, type PublicClient } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Card } from "@/components/Card";
import { SENT, useToast } from "@tpl/ui/molecules/Toasts";
import { PasteBox } from "@/components/payments/PasteBox";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { ccipAdapterAddress, paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { ADAPTER, readPayoutChecks, usePayoutChecks } from "@/hooks/usePayoutChecks";
import { PAYOUTS_KEY } from "@/hooks/usePayouts";
import { nowSeconds, useStoredProposal } from "@/hooks/useStoredProposal";
import { useVerdict } from "@/hooks/useVerdict";
import { api, OPEN_PROPOSALS_KEY } from "@/lib/api";
import { ccipMessage, explorerTx, HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortAddress } from "@tpl/shared/format";
import { withGasMargin } from "@/lib/gas";
import { payoutsIn, routeProblem } from "@/lib/payouts";
import { headline } from "@/lib/rules";
import { badSigners, chainProblems } from "@/lib/proposalChecks";
import { shortReason } from "@/lib/logScan";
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
export function ExecutePanel({
  initialProposal = "",
  initialApprovals = "",
  onExecuted,
}: {
  initialProposal?: string;
  initialApprovals?: string;
  onExecuted: () => void;
}) {
  const { address } = useConnection();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const queryClient = useQueryClient();

  const startToast = useToast();

  const [proposalText, setProposalText] = useState(initialProposal);
  const [approvalsText, setApprovalsText] = useState(initialApprovals);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [executed, setExecuted] = useState<ProposalPackage["calls"] | null>(null); // what was just paid, for the confirmation
  const [sentToBase, setSentToBase] = useState<Hex[]>([]); // CCIP message ids of the payouts it sent, to follow them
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

  function clear() {
    setProposalText("");
    setApprovalsText("");
    setError(null);
  }

  /** Editing a box starts something new: the previous result no longer belongs to it. */
  function edit(set: (text: string) => void, text: string) {
    set(text);
    setExecuted(null);
    setSentToBase([]);
    setTxHash(null);
    setError(null);
  }

  async function execute() {
    if (!pkg || !client) return;
    setBusy(true);
    setError(null);
    setTxHash(null);
    setExecuted(null);
    setSentToBase([]);
    const progress = startToast();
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
      progress.update(SENT);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("execute reverted: nothing was paid");
      setExecuted(pkg.calls);
      if (payouts.length > 0) {
        // The same event the payouts list reads (usePayouts), from our adapter only
        const fromAdapter = receipt.logs.filter((log) => log.address.toLowerCase() === ADAPTER.address.toLowerCase());
        setSentToBase(parseEventLogs({ abi: ADAPTER.abi, eventName: "PayoutSent", logs: fromAdapter }).map((log) => log.args.messageId));
      }
      clear();
      onExecuted();
      progress.done("The money has left the Safe.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: OPEN_PROPOSALS_KEY }), // the service drops it from the list
        payouts.length > 0 && queryClient.invalidateQueries({ queryKey: PAYOUTS_KEY }), // and it shows as sent to Base
      ]);
    } catch (e) {
      setError(shortReason(e));
      progress.fail("Nothing was paid.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Execute" note="Anyone on the team">
      <div className="grid gap-3 text-sm">
        {api && proposalText === "" && !executed && <p className="text-muted-foreground">Choose Review on a payment under Open proposals.</p>}
        {pkg && <PaymentSummary calls={pkg.calls} />}
        {pkg && verdict.data && <p className="text-lg font-semibold">{headline(verdict.data, sorted.length)}</p>}
        {payouts.length > 0 && <PayoutNotes problems={checks.data?.problems} warnings={checks.data?.warnings} error={checks.error} />}
        {pkg && (
          <p>
            Approvals: {sorted.length} of {needed} needed
            {sorted.length > 0 && (
              <>
                {" ("}
                {sorted.map((s, i) => (
                  <Fragment key={s.approval.approver}>
                    {i > 0 && ", "}
                    <AddressLink address={s.approval.approver} />
                  </Fragment>
                ))}
                )
              </>
            )}
          </p>
        )}
        {problems.length > 0 && (
          <ul className="list-disc pl-5 text-destructive">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {(pkg || problems.length > 0) && (
          <div className="flex flex-wrap gap-3">
            <button
              className="btn"
              aria-busy={busy}
              disabled={!pkg || problems.length > 0 || !enough || busy || checking || !payoutReady}
              onClick={execute}
            >
              {busy ? "Executing…" : checking ? "Checking…" : "Execute payment"}
            </button>
            <button className="btn-quiet" disabled={busy} onClick={clear}>
              Clear
            </button>
          </div>
        )}
        {executed && (
          <div className="result-ok" data-testid="executed">
            <p>Payment executed.</p>
            <PaymentSummary calls={executed} />
            {sentToBase.map(
              (messageId) =>
                ccipMessage(messageId) && (
                  <a key={messageId} className="link" href={ccipMessage(messageId)} target="_blank" rel="noreferrer">
                    Follow on CCIP
                  </a>
                ),
            )}
          </div>
        )}
        {txHash &&
          (explorerTx(txHash) ? (
            <a className="link" href={explorerTx(txHash)} target="_blank" rel="noreferrer">
              Transaction {shortAddress(txHash)} on Etherscan
            </a>
          ) : (
            <p>Transaction {shortAddress(txHash)}</p>
          ))}
        {error && <p className="text-destructive">{error}</p>}
        <PasteBox>
          <label className="grid gap-1">
            <span className="text-muted-foreground">
              {api ? "Proposal package (filled by Review under Open proposals, or pasted)" : "Paste the proposal package"}
            </span>
            <textarea
              className="field font-mono text-xs"
              rows={4}
              disabled={busy}
              value={proposalText}
              onChange={(e) => edit(setProposalText, e.target.value)}
            />
          </label>
          <label className="grid gap-1">
            <span className="text-muted-foreground">
              {api
                ? "Approval packages (filled with the saved approvals, or pasted; a blank line between them)"
                : "Paste the approval packages (separate them with a blank line)"}
            </span>
            <textarea
              className="field font-mono text-xs"
              rows={6}
              disabled={busy}
              value={approvalsText}
              onChange={(e) => edit(setApprovalsText, e.target.value)}
            />
          </label>
        </PasteBox>
      </div>
    </Card>
  );
}

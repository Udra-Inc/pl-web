"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { type Hex, parseEventLogs, type PublicClient } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";

import { usePackageToExecute } from "@/hooks/usePackageToExecute";
import { ADAPTER, readPayoutChecks } from "@/hooks/usePayoutChecks";
import { PAYOUTS_KEY } from "@/hooks/usePayouts";
import { nowSeconds } from "@/hooks/useStoredProposal";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import { api, OPEN_PROPOSALS_KEY } from "@/lib/api";
import { withGasMargin } from "@/lib/gas";
import type { ProposalPackage } from "@/lib/proposal";
import { chainProblems } from "@/lib/proposalChecks";
import { headline } from "@/lib/rules";
import { ccipMessage, explorerTx, HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortAddress } from "@tpl/shared/format";
import { paymentModuleAbi, paymentModuleAddress } from "@tpl/shared/generated";

import { PasteBox } from "@/components/payments/PasteBox";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { Button, ErrorText, ExternalLink, Result, TextArea } from "@tpl/ui/atoms";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { ErrorList } from "@tpl/ui/molecules/ErrorList";
import { Field } from "@tpl/ui/molecules/Field";
import { Card } from "@tpl/ui/molecules/Section";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];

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
  const { busy, error, run, clearError } = useTransaction();

  const [proposalText, setProposalText] = useState(initialProposal);
  const [approvalsText, setApprovalsText] = useState(initialApprovals);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [executed, setExecuted] = useState<ProposalPackage["calls"] | null>(null); // what was just paid, for the confirmation
  const [sentToBase, setSentToBase] = useState<Hex[]>([]); // CCIP message ids of the payouts it sent, to follow them

  const { pkg, sorted, problems, payouts, checks, payoutReady, stored, checking, verdict, needed, enough } = usePackageToExecute(
    proposalText,
    approvalsText,
  );

  function clear() {
    setProposalText("");
    setApprovalsText("");
    clearError();
  }

  /** Editing a box starts something new: the previous result no longer belongs to it. */
  function edit(set: (text: string) => void, text: string) {
    set(text);
    setExecuted(null);
    setSentToBase([]);
    setTxHash(null);
    clearError();
  }

  async function execute() {
    if (!pkg || !client) return;
    setTxHash(null);
    setExecuted(null);
    setSentToBase([]);
    await run({ failed: "Nothing was paid." }, async (tx) => {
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
      const receipt = await tx.confirm(client, hash, "execute reverted: nothing was paid");
      setExecuted(pkg.calls);
      if (payouts.length > 0) {
        // The same event the payouts list reads (usePayouts), from our adapter only
        const fromAdapter = receipt.logs.filter((log) => log.address.toLowerCase() === ADAPTER.address.toLowerCase());
        setSentToBase(parseEventLogs({ abi: ADAPTER.abi, eventName: "PayoutSent", logs: fromAdapter }).map((log) => log.args.messageId));
      }
      clear();
      onExecuted();
      tx.done("The money has left the Safe.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: OPEN_PROPOSALS_KEY }), // the service drops it from the list
        payouts.length > 0 && queryClient.invalidateQueries({ queryKey: PAYOUTS_KEY }), // and it shows as sent to Base
      ]);
    });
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
        <ErrorList problems={problems} />
        {(pkg || problems.length > 0) && (
          <div className="flex flex-wrap gap-3">
            <Button busy={busy} disabled={!pkg || problems.length > 0 || !enough || checking || !payoutReady} onClick={execute}>
              {busy ? "Executing…" : checking ? "Checking…" : "Execute payment"}
            </Button>
            <Button kind="quiet" disabled={busy} onClick={clear}>
              Clear
            </Button>
          </div>
        )}
        {executed && (
          <Result data-testid="executed">
            <p>Payment executed.</p>
            <PaymentSummary calls={executed} />
            {sentToBase.map((messageId) => (
              <ExternalLink key={messageId} href={ccipMessage(messageId)}>
                Follow on CCIP
              </ExternalLink>
            ))}
          </Result>
        )}
        {txHash &&
          (explorerTx(txHash) ? (
            <ExternalLink href={explorerTx(txHash)}>Transaction {shortAddress(txHash)} on Etherscan</ExternalLink>
          ) : (
            <p>Transaction {shortAddress(txHash)}</p>
          ))}
        <ErrorText>{error}</ErrorText>
        <PasteBox>
          <Field tight label={api ? "Proposal package (filled by Review under Open proposals, or pasted)" : "Paste the proposal package"}>
            <TextArea rows={4} disabled={busy} value={proposalText} onChange={(e) => edit(setProposalText, e.target.value)} />
          </Field>
          <Field
            tight
            label={
              api
                ? "Approval packages (filled with the saved approvals, or pasted; a blank line between them)"
                : "Paste the approval packages (separate them with a blank line)"
            }
          >
            <TextArea rows={6} disabled={busy} value={approvalsText} onChange={(e) => edit(setApprovalsText, e.target.value)} />
          </Field>
        </PasteBox>
      </div>
    </Card>
  );
}

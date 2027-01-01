"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import type { Address } from "viem";
import { useConnection, useSignTypedData } from "wagmi";

import { usePackageToApprove } from "@/hooks/usePackageToApprove";
import { nowSeconds } from "@/hooks/useStoredProposal";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import { api, ApiError, OPEN_PROPOSALS_KEY } from "@/lib/api";
import { singlePayment } from "@/lib/payment";
import { type Approval, approvalPackage, approvalTypedData, randomNonce, toJson } from "@/lib/proposal";
import { chainProblems } from "@/lib/proposalChecks";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortReason } from "@tpl/shared/errors";
import { paymentModuleAddress } from "@tpl/shared/generated";

import { PasteBox } from "@/components/payments/PasteBox";
import { PaymentRules } from "@/components/payments/PaymentRules";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { Amount, Button, ErrorText, Result, TextArea } from "@tpl/ui/atoms";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { CopyBox } from "@tpl/ui/molecules/CopyBox";
import { ErrorList } from "@tpl/ui/molecules/ErrorList";
import { Field } from "@tpl/ui/molecules/Field";
import { Half, SplitPanel } from "@tpl/ui/molecules/SplitPanel";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];
const NO_ROLE = `0x${"0".repeat(64)}` as const;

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
  const signTypedData = useSignTypedData();
  const queryClient = useQueryClient();

  const [text, setText] = useState(initialProposal);
  const { busy, error, run, clearError } = useTransaction(); // busy from the check before the wallet opens until the approval is saved
  const [approvalJson, setApprovalJson] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const { pkg, parseError, stored, verdict, checks, allProblems, canSign } = usePackageToApprove(text, address);

  async function approve() {
    if (!pkg || !address) return;
    setSaved(null);
    await run({ failed: "The approval was not saved." }, async (tx) => {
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
        tx.update("Signed. Sharing it with the team.");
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
      tx.done("Your signature is in.");
    });
  }

  const payment = pkg ? singlePayment(pkg.calls) : undefined;
  const known = text === initialProposal ? signers : undefined;
  return (
    <SplitPanel awake={allProblems.length > 0}>
      <Half className="text-sm">
        <h2 className="text-base text-muted-foreground">Review payment</h2>
        {payment && <Amount aria-hidden="true" value={payment.amount} unit={payment.symbol} />}
        {pkg && (
          <>
            <PaymentSummary calls={pkg.calls} />
            <PayoutNotes warnings={[...(checks.data?.problems ?? []), ...(checks.data?.warnings ?? [])]} />
            {stored.error && <ErrorText>Could not read the proposal: {shortReason(stored.error)}</ErrorText>}
            <ErrorList problems={allProblems} />
            {!address && <p>Connect an APPROVER wallet to sign.</p>}
          </>
        )}
        {!pkg && !saved && <p className="text-muted-foreground">Choose Review on a payment under Open proposals.</p>}
        <ErrorText>{parseError}</ErrorText>
        {saved && <Result>{saved}</Result>}
        <ErrorText>{error}</ErrorText>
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
              <Button kind="main" busy={busy} disabled={!canSign} onClick={approve}>
                {busy ? "Waiting for your wallet…" : "I checked it: sign"}
              </Button>
              <Button
                kind="quiet"
                className="px-5"
                disabled={busy}
                onClick={() => {
                  setText("");
                  setApprovalJson(null);
                  clearError();
                }}
              >
                Clear
              </Button>
            </div>
          )}
          <PasteBox>
            <Field tight label="Proposal package">
              <TextArea
                rows={6}
                disabled={busy}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setApprovalJson(null);
                  setSaved(null);
                  clearError();
                }}
              />
            </Field>
          </PasteBox>
        </div>
      </Half>
      <Half>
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
      </Half>
    </SplitPanel>
  );
}

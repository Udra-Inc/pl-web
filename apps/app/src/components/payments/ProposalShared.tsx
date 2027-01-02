import type { Sharing } from "@/hooks/useShareProposal";

import { api } from "@/lib/api";
import { type ProposalPackage, toJson } from "@/lib/proposal";

import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { Button, ErrorText, Result } from "@tpl/ui/atoms";
import { CopyBox } from "@tpl/ui/molecules/CopyBox";

/** After the proposal is on-chain: whether the approvers can see it, and the package to hand over if they can't (B1b). */
export function ProposalShared({ proposed, sharing, onRetry }: { proposed: ProposalPackage; sharing: Sharing | null; onRetry: () => void }) {
  return (
    <>
      {sharing?.state === "sharing" && <p>Proposed on-chain. Sharing it with the approvers…</p>}
      {sharing?.state === "shared" && (
        <Result>
          <p>Proposed and shared: approvers see it under Open proposals.</p>
          <PaymentSummary calls={proposed.calls} />
        </Result>
      )}
      {sharing?.state === "failed" && (
        <div className="grid gap-2">
          <ErrorText>Proposed on-chain, but not shared: {sharing.error}</ErrorText>
          <Button kind="quiet" onClick={onRetry}>
            Try sharing again
          </Button>
        </div>
      )}
      {api ? (
        <details>
          <summary className="w-fit text-muted-foreground hover:text-foreground">Or copy the package by hand</summary>
          <CopyBox label="Proposal package" text={toJson(proposed)} />
        </details>
      ) : (
        <CopyBox label="Proposal package: send it to the approvers" text={toJson(proposed)} />
      )}
    </>
  );
}

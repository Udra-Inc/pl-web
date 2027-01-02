"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { usePublicClient, useWriteContract } from "wagmi";

import { ESCROW } from "@/hooks/useInvoices";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import type { StoredDecision } from "@/lib/api";
import { DECISION_ACTIONS } from "@/lib/decision";
import { decisionSummary, makerProblems, type Roles, signedByChecker } from "@/lib/escrowDecisions";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import type { Entry } from "@tpl/shared/invoices";

import { Button, ErrorText } from "@tpl/ui/atoms";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { ErrorList } from "@tpl/ui/molecules/ErrorList";
import { etherscanLink } from "@tpl/ui/molecules/Toasts";

function time(seconds: bigint): string {
  return `${new Date(Number(seconds) * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** The maker's part: a shared decision, checked in this browser (signature included), then submitted to the Escrow. */
export function SubmitDecision({
  stored,
  entry,
  issuer,
  account,
  roles,
  now,
  onSubmitted,
}: {
  stored: StoredDecision;
  entry: Entry;
  issuer: Address | undefined;
  account: Address | undefined;
  roles: Roles | undefined;
  now: bigint;
  onSubmitted: () => void;
}) {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const { busy, error, run } = useTransaction();
  const pkg = stored.package;
  const { decision, signature } = pkg.signed;
  const signatureCheck = useQuery({ queryKey: ["decision-signature", stored.digest], queryFn: () => signedByChecker(pkg), staleTime: Infinity });

  const problems =
    account && roles
      ? makerProblems(pkg, { escrow: ESCROW.address, chainId: HUB_CHAIN_ID, entry, issuer, maker: account, makerRoles: roles, now })
      : [];
  if (signatureCheck.data === false) problems.unshift("The signature is not the checker's: don't submit it.");
  const mine = account !== undefined && decision.checker.toLowerCase() === account.toLowerCase();

  async function submit() {
    if (!client) return;
    await run({ failed: "Nothing was moved or changed." }, async (tx) => {
      const onChainDecision = { ...decision, action: DECISION_ACTIONS.indexOf(decision.action) };
      const functionName = decision.action === "CLEAR" ? "clear" : "reject";
      const hash = await writeContract.mutateAsync({ ...ESCROW, functionName, args: [onChainDecision, signature] });
      await tx.confirm(client, hash, `${functionName} failed on-chain (tx ${hash})`);
      tx.done(
        `Payment #${entry.id} is ${decision.action === "CLEAR" ? "cleared: it can move to the Safe" : "rejected: it goes back to its payer"}.`,
        etherscanLink(hash),
      );
      onSubmitted();
    });
  }

  return (
    <div className="grid gap-2 rounded-lg bg-background/50 p-4" data-testid={`decision-${stored.digest}`}>
      <p className="font-medium">{decisionSummary(decision)}</p>
      <p className="text-xs text-muted-foreground">
        Signed by <AddressLink address={decision.checker} /> · valid until {time(decision.deadline)}
        {signatureCheck.data === true && " · signature checked in this browser"}
      </p>
      {!roles?.approver ? null : mine ? (
        <p className="text-muted-foreground">You signed this decision: another approver must submit it.</p>
      ) : (
        <>
          <ErrorList problems={problems} />
          {account && (decision.action === "CLEAR" || decision.action === "REJECT") && (
            <Button busy={busy} disabled={problems.length > 0 || signatureCheck.data !== true} onClick={submit}>
              {busy ? "Waiting for your wallet…" : `I checked it: submit ${decision.action.toLowerCase()}`}
            </Button>
          )}
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

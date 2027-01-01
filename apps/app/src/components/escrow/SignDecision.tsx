"use client";

import { useState } from "react";
import { type Address, zeroHash } from "viem";
import { useSignTypedData } from "wagmi";

import { ESCROW } from "@/hooks/useInvoices";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import { api } from "@/lib/api";
import { type Decision, type DecisionAction, decisionTypedData } from "@/lib/decision";
import { deciderProblems, DECISION_LIFETIME_SECONDS, decisionPackage, entryProblem, reasonCode, type Roles } from "@/lib/escrowDecisions";
import { randomNonce } from "@/lib/proposal";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import type { Entry } from "@tpl/shared/invoices";

import { Button, ErrorText, Input, Result } from "@tpl/ui/atoms";
import { Field } from "@tpl/ui/molecules/Field";

/** The checker's part: pick CLEAR or REJECT (with a reason), sign the EIP-712 Decision, share it through the API. */
export function SignDecision({
  entry,
  issuer,
  account,
  roles,
  now,
  onShared,
}: {
  entry: Entry;
  issuer: Address | undefined;
  account: Address | undefined;
  roles: Roles | undefined;
  now: bigint;
  onShared: () => void;
}) {
  const signTypedData = useSignTypedData();
  const { busy, error, run } = useTransaction();
  const [reason, setReason] = useState("");
  const [pressed, setPressed] = useState<DecisionAction | null>(null); // which of the two buttons shows the spinner
  const [signed, setSigned] = useState(false);

  if (!account || !roles) return null;
  if (!roles.approver) return <p className="text-muted-foreground">Waiting for two approvers.</p>; // other roles only watch (W12)
  const problems = deciderProblems(account, roles, issuer);
  if (problems.length > 0) return <p className="text-muted-foreground">{problems.join(" ")}</p>;
  const reject = reasonCode(reason);

  async function sign(action: DecisionAction) {
    const service = api;
    if (!service || !account) return;
    const detail = action === "REJECT" ? (reject.ok ? reject.detail : null) : zeroHash;
    if (!detail) return;
    setPressed(action);
    setSigned(false);
    await run({ failed: "The decision was not signed." }, async (tx) => {
      const decision: Decision = {
        entryId: entry.id,
        action,
        detail,
        checker: account,
        nonce: randomNonce(),
        deadline: now + DECISION_LIFETIME_SECONDS,
      };
      const signature = await signTypedData.mutateAsync(decisionTypedData(ESCROW.address, HUB_CHAIN_ID, decision));
      await service.postDecision(decisionPackage(ESCROW.address, HUB_CHAIN_ID, decision, signature));
      setSigned(true);
      setReason("");
      tx.done("Your decision is signed.");
      onShared();
    });
  }

  const blockedClear = entryProblem("CLEAR", entry);
  const blockedReject = entryProblem("REJECT", entry);
  return (
    <div className="mt-auto grid gap-4">
      <Button
        kind="main"
        className="w-full"
        busy={busy && pressed === "CLEAR"}
        disabled={!api || busy || blockedClear !== null}
        onClick={() => sign("CLEAR")}
      >
        {busy && pressed === "CLEAR" ? "Waiting for your wallet…" : "Sign: clear"}
      </Button>
      <Field label="Or send it back, with a reason">
        <Input
          placeholder="WRONG_PAYER"
          disabled={busy}
          aria-label={`Reject reason for payment ${entry.id}`}
          value={reason}
          onChange={(e) => setReason(e.target.value.toUpperCase())}
        />
      </Field>
      {reason !== "" && !reject.ok && <ErrorText>{reject.error}</ErrorText>}
      <Button
        kind="quiet"
        className="w-full"
        busy={busy && pressed === "REJECT"}
        disabled={!api || busy || blockedReject !== null || !reject.ok}
        onClick={() => sign("REJECT")}
      >
        {busy && pressed === "REJECT" ? "Waiting for your wallet…" : "Sign: reject"}
      </Button>
      {signed && <Result>Signed and shared: another approver can now submit it.</Result>}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

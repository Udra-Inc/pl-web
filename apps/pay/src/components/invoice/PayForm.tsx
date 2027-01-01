"use client";

import { useState } from "react";
import { erc20Abi, formatUnits, type Hex } from "viem";
import { usePublicClient, useWriteContract } from "wagmi";

import { ESCROW } from "@/hooks/useInvoice";
import { mined } from "@tpl/ui/hooks/transaction";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import { checkPayment, entryMessage, payWarnings, recordedEntryIds, remaining } from "@/lib/pay";
import { explorerTx, HUB_CHAIN_ID } from "@tpl/shared/contracts";
import type { Invoice } from "@tpl/shared/invoices";
import type { Token } from "@tpl/shared/tokens";

import { Button, ErrorText, ExternalLink, Input, Result } from "@tpl/ui/atoms";
import { Field } from "@tpl/ui/molecules/Field";

export type Paid = { messages: string[]; tx: Hex };

/** What the payment's own transaction recorded, in plain words, with a link to it. */
export function PaidNotice({ paid }: { paid: Paid }) {
  return (
    <Result className="grid gap-2 text-sm" data-testid="pay-result">
      {paid.messages.map((m) => (
        <p key={m}>{m}</p>
      ))}
      <ExternalLink className="text-xs" href={explorerTx(paid.tx)}>
        View the transaction
      </ExternalLink>
    </Result>
  );
}

/** Approve exactly this amount (never an unlimited allowance), then `payInvoice`. Two wallet confirmations. */
export function PayForm({
  invoice,
  token,
  now,
  payer,
  allowance,
  onPaid,
}: {
  invoice: Invoice;
  token: Token;
  now: bigint;
  payer: Parameters<typeof checkPayment>[2];
  allowance: bigint | undefined;
  onPaid: (paid: Paid) => void;
}) {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const { busy, error, run } = useTransaction();
  const [step, setStep] = useState(""); // which of the two confirmations the button is waiting for
  const [amountText, setAmountText] = useState(() => formatUnits(remaining(invoice), token.decimals));
  const check = checkPayment(invoice, token, payer, amountText);
  const warnings = payWarnings(invoice, now);
  const needsApproval = check.ok && (allowance ?? 0n) < check.amount;

  async function pay() {
    if (!check.ok || !client) return;
    await run({ failed: "Your payment was not sent." }, async (tx) => {
      if (needsApproval) {
        setStep(`Step 1 of 2: approve ${amountText} ${token.symbol} in your wallet…`);
        const approveTx = await writeContract.mutateAsync({
          address: token.address,
          abi: erc20Abi,
          functionName: "approve",
          args: [ESCROW.address, check.amount],
          chainId: HUB_CHAIN_ID,
        });
        await mined(client, approveTx, "The approval failed on-chain.");
        tx.update("Approved. Now confirm the payment in your wallet.");
      }
      setStep(`${needsApproval ? "Step 2 of 2: pay" : "Pay"} ${amountText} ${token.symbol} in your wallet…`);
      const payTx = await writeContract.mutateAsync({
        ...ESCROW,
        functionName: "payInvoice",
        args: [invoice.id, token.address, check.amount],
      });
      const receipt = await tx.confirm(client, payTx, "The payment failed on-chain.");
      const recorded = await Promise.all(
        recordedEntryIds(receipt.logs).map((entryId) => client.readContract({ ...ESCROW, functionName: "getEntry", args: [entryId] })),
      );
      const left = remaining(invoice) - check.amount;
      if (left > 0n) setAmountText(formatUnits(left, token.decimals)); // a part was paid: offer the rest, not the same again
      tx.done("The escrow has your payment.");
      onPaid({ messages: recorded.map(entryMessage), tx: payTx });
    });
  }

  return (
    <section className="grid gap-4">
      <Field tight label={`Amount (${token.symbol})`}>
        <Input inputMode="decimal" value={amountText} disabled={busy} onChange={(e) => setAmountText(e.target.value)} />
      </Field>
      {warnings.map((w) => (
        <p key={w} className="text-warning">
          {w}
        </p>
      ))}
      {!check.ok && <ErrorText>{check.error}</ErrorText>}
      <Button kind="main" className="w-full" busy={busy} disabled={!check.ok} onClick={pay}>
        {busy ? step : `Pay ${amountText} ${token.symbol}`}
      </Button>
      {check.ok && needsApproval && !busy && (
        <p className="text-xs text-muted-foreground">Two confirmations: approve exactly this amount for the escrow, then pay.</p>
      )}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

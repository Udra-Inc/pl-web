"use client";

import { useState } from "react";
import { erc20Abi, formatUnits, type Hex, parseEventLogs, type PublicClient } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";

import { REGISTRY, SPOKE } from "@/hooks/useInvoice";
import { readOnTheWay, useSpokeQuote } from "@/hooks/useSpokePayment";
import { mined } from "@tpl/ui/hooks/transaction";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import { feeToSend, formatFee, spokeProblem, spokeWarnings, totalAmount } from "@/lib/crossChain";
import { checkPayment, type Payer, payWarnings, remaining } from "@/lib/pay";
import { HUB_CHAIN_ID, SPOKE_CHAIN_ID, spokeExplorerTx } from "@tpl/shared/contracts";
import { spokeGatewayAbi } from "@tpl/shared/generated";
import type { Invoice } from "@tpl/shared/invoices";
import type { Token } from "@tpl/shared/tokens";

import { Button, ErrorText, ExternalLink, Input, Result } from "@tpl/ui/atoms";
import { Field } from "@tpl/ui/molecules/Field";

/**
 * Pay a hub invoice from Base (W11b): approve exactly this amount for our gateway there, then `payInvoice` with the CCIP
 * fee in ETH. The payment is recorded on the hub when the message arrives, so success here means "sent", not "paid".
 */
export function PayFromBase({
  invoice,
  token,
  now,
  payer,
  allowance,
  onSent,
}: {
  invoice: Invoice;
  token: Token; // on Base
  now: bigint;
  payer: Payer;
  allowance: bigint | undefined;
  onSent: () => void;
}) {
  const { address } = useConnection();
  const client = usePublicClient({ chainId: SPOKE_CHAIN_ID });
  const hub = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const { busy, error, run } = useTransaction();
  const [step, setStep] = useState(""); // which of the two confirmations the button is waiting for
  const [amountText, setAmountText] = useState(() => formatUnits(remaining(invoice), token.decimals));
  const [sentTx, setSentTx] = useState<Hex | null>(null);

  const check = checkPayment(invoice, token, payer, amountText);
  const amount = check.ok ? check.amount : undefined;
  const { fee, feeError, ethBalance, lane } = useSpokeQuote(invoice, invoice.token, token, address, amount);
  const problem = check.ok ? spokeProblem({ lane, fee, ethBalance }) : check.error;
  const warnings = [...payWarnings(invoice, now), ...spokeWarnings({ lane, amount, dueDate: invoice.dueDate, now })];
  const needsApproval = amount !== undefined && (allowance ?? 0n) < amount;

  async function pay() {
    if (amount === undefined || !client || !hub || !address) return;
    setSentTx(null);
    await run({ failed: "Your payment was not sent." }, async (tx) => {
      if (needsApproval) {
        setStep(`Step 1 of 2: approve ${amountText} ${token.symbol} in your wallet…`);
        const approveTx = await writeContract.mutateAsync({
          address: token.address,
          abi: erc20Abi,
          functionName: "approve",
          args: [SPOKE.address, amount],
          chainId: SPOKE_CHAIN_ID,
        });
        await mined(client, approveTx, "The approval failed on-chain.");
        tx.update("Approved. Now confirm the payment in your wallet.");
      }
      setStep(`${needsApproval ? "Step 2 of 2: pay" : "Pay"} ${amountText} ${token.symbol} in your wallet…`);
      // Check once more, now: a payment may have been sent or have arrived since the page last looked. What is travelling
      // is read before the invoice, so one arriving in between counts twice (refused) rather than not at all (paid twice).
      const travelling = await readOnTheWay(client as PublicClient, hub as PublicClient, invoice.id);
      const latest = await hub.readContract({ ...REGISTRY, functionName: "getInvoice", args: [invoice.id] });
      const again = checkPayment({ ...latest, id: invoice.id }, token, { ...payer, onTheWay: totalAmount(travelling) }, amountText);
      if (!again.ok) throw new Error(again.error);
      // A fresh quote too: the approval may have taken a while, and too low a fee fails.
      const currentFee = await client.readContract({
        ...SPOKE,
        functionName: "quotePayInvoice",
        args: [invoice.id, address, token.address, amount],
      });
      const payTx = await writeContract.mutateAsync({
        ...SPOKE,
        functionName: "payInvoice",
        args: [invoice.id, token.address, amount],
        value: feeToSend(currentFee),
      });
      const receipt = await tx.confirm(client, payTx, "The payment failed on-chain.");
      if (parseEventLogs({ abi: spokeGatewayAbi, eventName: "InvoicePaymentSent", logs: receipt.logs }).length === 0) {
        throw new Error("The payment went through, but no cross-chain message was found. Don't pay again; ask the sender.");
      }
      setSentTx(payTx);
      const left = remaining(invoice) - (payer.onTheWay ?? 0n) - amount;
      if (left > 0n) setAmountText(formatUnits(left, token.decimals)); // a part was sent: offer the rest, not the same again
      tx.done("Your payment left Base.");
      onSent();
    });
  }

  const ready = check.ok && problem === null && fee !== undefined;
  return (
    <section className="grid gap-4">
      <h2 className="font-semibold">Pay from Base Sepolia</h2>
      <Field tight label={`Amount (${token.symbol})`}>
        <Input inputMode="decimal" value={amountText} disabled={busy} onChange={(e) => setAmountText(e.target.value)} />
      </Field>
      {fee !== undefined && (
        <p data-testid="ccip-fee">
          Cross-chain fee: about {formatFee(fee)}, on top of the amount. Your wallet sends 10% more in case it moves; what isn&apos;t used comes
          straight back.
        </p>
      )}
      {check.ok && feeError && <ErrorText>Couldn&apos;t get the cross-chain fee. Try again in a moment.</ErrorText>}
      {warnings.map((w) => (
        <p key={w} className="text-warning">
          {w}
        </p>
      ))}
      <ErrorText>{problem}</ErrorText>
      <Button kind="main" className="w-full" busy={busy} disabled={!ready} onClick={pay}>
        {busy ? step : `Pay ${amountText} ${token.symbol}`}
      </Button>
      {ready && needsApproval && !busy && (
        <p className="text-xs text-muted-foreground">Two confirmations: approve exactly this amount for the payment gateway, then pay.</p>
      )}
      <ErrorText>{error}</ErrorText>
      {sentTx && (
        <Result data-testid="sent-result">
          Sent from Base Sepolia. <ExternalLink href={spokeExplorerTx(sentTx)}>View the transaction</ExternalLink>
        </Result>
      )}
    </section>
  );
}

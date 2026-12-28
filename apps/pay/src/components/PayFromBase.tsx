"use client";

import { useState } from "react";
import { erc20Abi, formatUnits, parseEventLogs, type Hex, type PublicClient } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { REGISTRY, SPOKE } from "@/hooks/useInvoice";
import { readOnTheWay, useSpokeQuote } from "@/hooks/useSpokePayment";
import { feeToSend, formatFee, spokeProblem, spokeWarnings, totalAmount, type SentPayment } from "@/lib/crossChain";
import { checkPayment, payWarnings, remaining, type Payer } from "@/lib/pay";
import { ccipMessage, HUB_CHAIN_ID, SPOKE_CHAIN_ID, spokeExplorerTx } from "@tpl/shared/contracts";
import { formatToken } from "@tpl/shared/format";
import { spokeGatewayAbi } from "@tpl/shared/generated";
import type { Invoice } from "@tpl/shared/invoices";
import type { Token } from "@tpl/shared/tokens";

const box = "grid gap-3 rounded-md border border-black/10 p-4 text-sm dark:border-white/15";
const input = "rounded-md border border-black/15 p-2 dark:border-white/20";

type Step = { state: "idle" } | { state: "busy"; label: string } | { state: "failed"; error: string };

/** Payments that left Base and are still travelling: shown to anyone who opens the invoice, so nobody pays it twice. */
export function OnTheWay({ payments, token }: { payments: SentPayment[]; token: Token }) {
  if (payments.length === 0) return null;
  return (
    <section className={box} data-testid="on-the-way">
      <h2 className="font-medium">On its way from Base</h2>
      <ul className="grid gap-1">
        {payments.map((payment) => (
          <li key={payment.messageId}>
            {formatToken(payment.amount, token.decimals)} {token.symbol} left Base Sepolia.{" "}
            {ccipMessage(payment.messageId) && (
              <a className="underline" href={ccipMessage(payment.messageId)} target="_blank" rel="noreferrer">
                Follow it
              </a>
            )}
          </li>
        ))}
      </ul>
      <p className="opacity-70">
        It often takes 15 to 30 minutes to reach the treasury. This page updates by itself; you can also close it, the payment carries on.
      </p>
    </section>
  );
}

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
  const [amountText, setAmountText] = useState(() => formatUnits(remaining(invoice), token.decimals));
  const [step, setStep] = useState<Step>({ state: "idle" });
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
    try {
      if (needsApproval) {
        setStep({ state: "busy", label: `Step 1 of 2: approve ${amountText} ${token.symbol} in your wallet…` });
        const approveTx = await writeContract.mutateAsync({
          address: token.address,
          abi: erc20Abi,
          functionName: "approve",
          args: [SPOKE.address, amount],
          chainId: SPOKE_CHAIN_ID,
        });
        const approved = await client.waitForTransactionReceipt({ hash: approveTx });
        if (approved.status !== "success") throw new Error("The approval failed on-chain.");
      }
      setStep({ state: "busy", label: `${needsApproval ? "Step 2 of 2: pay" : "Pay"} ${amountText} ${token.symbol} in your wallet…` });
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
      const receipt = await client.waitForTransactionReceipt({ hash: payTx });
      if (receipt.status !== "success") throw new Error("The payment failed on-chain.");
      if (parseEventLogs({ abi: spokeGatewayAbi, eventName: "InvoicePaymentSent", logs: receipt.logs }).length === 0) {
        throw new Error("The payment went through, but no cross-chain message was found. Don't pay again; ask the sender.");
      }
      setSentTx(payTx);
      setStep({ state: "idle" });
      onSent();
    } catch (e) {
      const message = e instanceof Error ? ((e as { shortMessage?: string }).shortMessage ?? e.message) : String(e);
      setStep({ state: "failed", error: message.split("\n")[0]! });
    }
  }

  const busy = step.state === "busy";
  const ready = check.ok && problem === null && fee !== undefined;
  return (
    <section className={box}>
      <h2 className="font-medium">Pay from Base Sepolia</h2>
      <label className="grid gap-1">
        <span className="opacity-70">Amount ({token.symbol})</span>
        <input className={input} inputMode="decimal" value={amountText} disabled={busy} onChange={(e) => setAmountText(e.target.value)} />
      </label>
      {fee !== undefined && (
        <p data-testid="ccip-fee">
          Cross-chain fee: about {formatFee(fee)}, on top of the amount. Your wallet sends 10% more in case it moves; what isn&apos;t used comes
          straight back.
        </p>
      )}
      {check.ok && feeError && <p className="text-red-600">Couldn&apos;t get the cross-chain fee. Try again in a moment.</p>}
      {warnings.map((w) => (
        <p key={w} className="text-amber-700 dark:text-amber-400">
          {w}
        </p>
      ))}
      {problem && <p className="text-red-600">{problem}</p>}
      <button
        className="w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
        disabled={!ready || busy}
        onClick={pay}
      >
        {busy ? step.label : `Pay ${amountText} ${token.symbol}`}
      </button>
      {ready && needsApproval && !busy && (
        <p className="text-xs opacity-70">Two confirmations: approve exactly this amount for the payment gateway, then pay.</p>
      )}
      {step.state === "failed" && <p className="text-red-600">{step.error}</p>}
      {sentTx && (
        <p className="text-green-700 dark:text-green-400" data-testid="sent-result">
          Sent from Base Sepolia.{" "}
          {spokeExplorerTx(sentTx) && (
            <a className="underline" href={spokeExplorerTx(sentTx)} target="_blank" rel="noreferrer">
              View the transaction
            </a>
          )}
        </p>
      )}
    </section>
  );
}

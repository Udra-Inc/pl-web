"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { erc20Abi, formatUnits, zeroAddress, zeroHash, type Hex } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Cat } from "@tpl/ui/atoms/Cat";
import { ClaimRefund } from "@/components/ClaimRefund";
import { ConnectButton } from "@/components/ConnectButton";
import { OnTheWay, PayFromBase } from "@/components/PayFromBase";
import { SENT, useToast } from "@tpl/ui/molecules/Toasts";
import { ESCROW, useInvoice } from "@/hooks/useInvoice";
import { useOnTheWay } from "@/hooks/useSpokePayment";
import { totalAmount } from "@/lib/crossChain";
import { API_URL, fetchVerifiedDocument, type DocumentResult } from "@/lib/document";
import {
  checkPayment,
  docTokenFromHash,
  entryMessage,
  invoiceProblem,
  parseInvoiceId,
  payRoute,
  payToken,
  payWarnings,
  recordedEntryIds,
  remaining,
} from "@/lib/pay";
import { explorerTx, HUB_CHAIN_ID, SPOKE_CHAIN_ID } from "@tpl/shared/contracts";
import { formatToken } from "@tpl/shared/format";
import { invoiceLabel, type Entry, type Invoice } from "@tpl/shared/invoices";
import { chainName } from "@tpl/shared/policy";
import { tokenByAddress, type Token } from "@tpl/shared/tokens";

const box = "grid gap-4";
const input = "field";

function day(seconds: bigint): string {
  return new Date(Number(seconds) * 1000).toISOString().slice(0, 10);
}

/** The link's fragment (`#doc=…`), read in the browser only: it never reaches the server. */
function useHash(): string {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("hashchange", onChange);
      return () => window.removeEventListener("hashchange", onChange);
    },
    () => window.location.hash,
    () => "",
  );
}

/**
 * The page a payer opens from a pay link (W8): the invoice as it stands on-chain, its document checked against the
 * on-chain hash, and approve + pay into the Escrow. Everything shown comes from the chain; the API only serves the file.
 */
export function InvoicePay({ idText }: { idText: string }) {
  const id = parseInvoiceId(idText);
  if (id === null) return <p className="text-sm text-destructive">&ldquo;{idText}&rdquo; is not an invoice number.</p>;
  return <InvoiceView id={id} />;
}

function InvoiceView({ id }: { id: bigint }) {
  const { address, chainId } = useConnection();
  const { invoice, entries, now, balance, allowance, error, refresh } = useInvoice(id, address);
  const docToken = docTokenFromHash(useHash());
  const payChainId = invoice && payRoute(invoice) === "spoke" ? SPOKE_CHAIN_ID : HUB_CHAIN_ID;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Invoice #{id.toString()}</h1>
        <ConnectButton chainId={payChainId} />
      </div>
      {error && <p className="text-sm text-destructive">Couldn&apos;t read the invoice from the chain. Try again in a moment.</p>}
      {!error && (!invoice || now === undefined) && (
        <div className="grid gap-3" role="status">
          <span className="sr-only">Reading the invoice from the chain…</span>
          <span className="loading w-2/3" />
          <span className="loading w-1/3" />
        </div>
      )}
      {invoice && now !== undefined && (
        <Loaded
          invoice={invoice}
          entries={entries}
          now={now}
          docToken={docToken}
          payer={{ account: address, onPayChain: chainId === payChainId, balance }}
          allowance={allowance}
          onPaid={refresh}
        />
      )}
    </div>
  );
}

function Loaded({
  invoice,
  entries,
  now,
  docToken,
  payer,
  allowance,
  onPaid,
}: {
  invoice: Invoice;
  entries: Entry[];
  now: bigint;
  docToken: string | undefined;
  payer: Parameters<typeof checkPayment>[2];
  allowance: bigint | undefined;
  onPaid: () => void;
}) {
  const token = tokenByAddress(invoice.token);
  const problem = invoiceProblem(invoice);
  const fromBase = payRoute(invoice) === "spoke";
  const tokenToPay = payToken(invoice);
  const travelling = useOnTheWay(invoice.id, fromBase && problem === null);
  // Kept here, not in the form: a payment that completes the invoice removes the form ("paid in full").
  const [paid, setPaid] = useState<Paid | null>(null);
  const plain = (amount: bigint) => (token ? formatToken(amount, token.decimals) : amount.toString());
  const money = (amount: bigint) => (token ? `${formatToken(amount, token.decimals)} ${token.symbol}` : `${amount} units`);

  if (invoice.status === 0) return <p className="text-sm">{problem}</p>;
  return (
    <>
      <section className="split with-cat">
        <Cat />
        <div className="half text-sm">
          <p className="flex items-center gap-3 text-base text-muted-foreground">
            {problem ? "Invoice total" : "Left to pay"}
            <span className={`tag ${invoiceLabel(invoice, now) === "Paid" ? "tag-ok" : ""}`} data-testid="invoice-status">
              {invoiceLabel(invoice, now)}
            </span>
          </p>
          <p className="flex flex-wrap items-baseline gap-x-4">
            <strong className="amount">{plain(problem ? invoice.amount : remaining(invoice))}</strong>
            <span className="text-2xl font-medium text-muted-foreground">{token?.symbol ?? "units"}</span>
          </p>
          {paid && <PaidNotice paid={paid} />}
          {fromBase && tokenToPay && problem === null && <OnTheWay payments={travelling.payments ?? []} token={tokenToPay} />}
          {problem ? (
            <p>{problem}</p>
          ) : fromBase ? (
            tokenToPay &&
            (travelling.payments ? (
              <PayFromBase
                invoice={invoice}
                token={tokenToPay}
                now={now}
                payer={{ ...payer, onTheWay: totalAmount(travelling.payments) }}
                allowance={allowance}
                onSent={() => {
                  void travelling.refresh();
                  onPaid();
                }}
              />
            ) : (
              // Paying without knowing what is already travelling could pay the invoice twice, so the form waits.
              <p className={travelling.error ? "text-destructive" : "text-muted-foreground"}>
                {travelling.error
                  ? "Couldn't check whether a payment is already on its way from Base, so paying is off for now. Trying again…"
                  : "Checking for payments already on their way from Base…"}
              </p>
            ))
          ) : (
            token && (
              <PayForm
                invoice={invoice}
                token={token}
                now={now}
                payer={payer}
                allowance={allowance}
                onPaid={(result) => {
                  setPaid(result);
                  onPaid();
                }}
              />
            )
          )}
        </div>
        <div className="half text-sm">
          <dl className="rows lg:pt-6">
            <div>
              <dt className="text-muted-foreground">Paid so far</dt>
              <dd>
                {money(invoice.paid)} of {money(invoice.amount)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Due</dt>
              <dd>{day(invoice.dueDate)} (UTC)</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Billed to</dt>
              <dd className="text-right" title={invoice.payer}>
                {invoice.payer === zeroAddress ? "any payer the treasury has approved" : <AddressLink address={invoice.payer} chain={invoice.payerChain} />} on{" "}
                {chainName(invoice.payerChain)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Paid into</dt>
              <dd className="text-right" title={ESCROW.address}>
                the treasury&apos;s escrow <AddressLink address={ESCROW.address} />
              </dd>
            </div>
          </dl>
          <DocumentPanel invoiceId={invoice.id} docHash={invoice.docHash} token={docToken} />
        </div>
      </section>
      {entries.length > 0 && (
        <section className="grid gap-3 text-sm">
          <h2 className="text-base text-muted-foreground">Payments on this invoice</h2>
          <ul className="rows">
            {entries.map((entry) => (
              <li key={entry.id.toString()} className="flex-wrap" data-testid={`entry-${entry.id}`}>
                <span>
                  <span className="font-mono">
                    <AddressLink address={entry.payer} chain={entry.sourceChain} />
                  </span> paid {money(entry.amount)}: {entryMessage(entry)}
                </span>{" "}
                <ClaimRefund entry={entry} onClaimed={onPaid} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** The invoice's document, offered only once its bytes match the on-chain hash (checked here, not by the API). */
function DocumentPanel({ invoiceId, docHash, token }: { invoiceId: bigint; docHash: Hex; token: string | undefined }) {
  const [result, setResult] = useState<(DocumentResult & { url?: string }) | null>(null);
  const canFetch = docHash !== zeroHash && token !== undefined && API_URL !== "";

  // Fetch, check, and make a download link for the checked bytes. The file is never shown inside this page.
  useEffect(() => {
    if (!canFetch) return;
    let cancelled = false;
    let url: string | undefined;
    void fetchVerifiedDocument(API_URL, invoiceId, token!, docHash).then((r) => {
      if (cancelled) return;
      if (r.ok) url = URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: r.contentType }));
      setResult({ ...r, url });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [canFetch, invoiceId, token, docHash]);

  let body;
  if (docHash === zeroHash) body = <p className="text-muted-foreground">This invoice has no document.</p>;
  else if (!token) body = <p className="text-muted-foreground">This invoice has a document. Ask the sender for the full pay link to see it.</p>;
  else if (API_URL === "") body = <p className="text-muted-foreground">This page isn&apos;t set up to show documents.</p>;
  else if (!result) body = <p className="text-muted-foreground">Checking the document…</p>;
  else if (!result.ok) body = <p className="text-destructive">{result.reason}</p>;
  else
    body = (
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-success">Verified: it matches the hash on the invoice.</span>
        {result.url && (
          <a className="btn-quiet" href={result.url} download={result.filename}>
            Download {result.filename}
          </a>
        )}
      </div>
    );

  return (
    <section className="grid gap-3" data-testid="document">
      <h2 className="text-muted-foreground">Document</h2>
      {body}
    </section>
  );
}

type Paid = { messages: string[]; tx: Hex };
type Step = { state: "idle" } | { state: "busy"; label: string } | { state: "failed"; error: string };

/** What the payment's own transaction recorded, in plain words, with a link to it. */
function PaidNotice({ paid }: { paid: Paid }) {
  return (
    <section className="result-ok grid gap-2 text-sm" data-testid="pay-result">
      {paid.messages.map((m) => (
        <p key={m}>{m}</p>
      ))}
      {explorerTx(paid.tx) && (
        <a className="link text-xs" href={explorerTx(paid.tx)} target="_blank" rel="noreferrer">
          View the transaction
        </a>
      )}
    </section>
  );
}

/** Approve exactly this amount (never an unlimited allowance), then `payInvoice`. Two wallet confirmations. */
function PayForm({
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
  const startToast = useToast();
  const [amountText, setAmountText] = useState(() => formatUnits(remaining(invoice), token.decimals));
  const [step, setStep] = useState<Step>({ state: "idle" });
  const check = checkPayment(invoice, token, payer, amountText);
  const warnings = payWarnings(invoice, now);
  const needsApproval = check.ok && (allowance ?? 0n) < check.amount;

  async function pay() {
    if (!check.ok || !client) return;
    const progress = startToast();
    try {
      if (needsApproval) {
        setStep({ state: "busy", label: `Step 1 of 2: approve ${amountText} ${token.symbol} in your wallet…` });
        const approveTx = await writeContract.mutateAsync({
          address: token.address,
          abi: erc20Abi,
          functionName: "approve",
          args: [ESCROW.address, check.amount],
          chainId: HUB_CHAIN_ID,
        });
        const approved = await client.waitForTransactionReceipt({ hash: approveTx });
        if (approved.status !== "success") throw new Error("The approval failed on-chain.");
      }
      if (needsApproval) progress.update("Approved. Now confirm the payment in your wallet.");
      setStep({ state: "busy", label: `${needsApproval ? "Step 2 of 2: pay" : "Pay"} ${amountText} ${token.symbol} in your wallet…` });
      const payTx = await writeContract.mutateAsync({
        ...ESCROW,
        functionName: "payInvoice",
        args: [invoice.id, token.address, check.amount],
      });
      progress.update(SENT);
      const receipt = await client.waitForTransactionReceipt({ hash: payTx });
      if (receipt.status !== "success") throw new Error("The payment failed on-chain.");
      const recorded = await Promise.all(
        recordedEntryIds(receipt.logs).map((entryId) => client.readContract({ ...ESCROW, functionName: "getEntry", args: [entryId] })),
      );
      const left = remaining(invoice) - check.amount;
      if (left > 0n) setAmountText(formatUnits(left, token.decimals)); // a part was paid: offer the rest, not the same again
      setStep({ state: "idle" });
      progress.done("The escrow has your payment.");
      onPaid({ messages: recorded.map(entryMessage), tx: payTx });
    } catch (e) {
      const message = e instanceof Error ? ((e as { shortMessage?: string }).shortMessage ?? e.message) : String(e);
      setStep({ state: "failed", error: message.split("\n")[0]! });
      progress.fail("Your payment was not sent.");
    }
  }

  const busy = step.state === "busy";
  return (
    <section className={box}>
      <label className="grid gap-1">
        <span className="text-muted-foreground">Amount ({token.symbol})</span>
        <input className={input} inputMode="decimal" value={amountText} disabled={busy} onChange={(e) => setAmountText(e.target.value)} />
      </label>
      {warnings.map((w) => (
        <p key={w} className="text-warning">
          {w}
        </p>
      ))}
      {!check.ok && <p className="text-destructive">{check.error}</p>}
      <button className="btn btn-main w-full" aria-busy={busy} disabled={!check.ok || busy} onClick={pay}>
        {busy ? step.label : `Pay ${amountText} ${token.symbol}`}
      </button>
      {check.ok && needsApproval && !busy && (
        <p className="text-xs text-muted-foreground">Two confirmations: approve exactly this amount for the escrow, then pay.</p>
      )}
      {step.state === "failed" && <p className="text-destructive">{step.error}</p>}
    </section>
  );
}

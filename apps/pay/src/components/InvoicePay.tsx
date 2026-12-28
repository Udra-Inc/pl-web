"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { erc20Abi, formatUnits, zeroAddress, zeroHash, type Hex } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { ClaimRefund } from "@/components/ClaimRefund";
import { ConnectButton } from "@/components/ConnectButton";
import { OnTheWay, PayFromBase } from "@/components/PayFromBase";
import { ESCROW, useInvoice } from "@/hooks/useInvoice";
import { useOnTheWay } from "@/hooks/useSpokePayment";
import { totalAmount } from "@/lib/crossChain";
import { API_URL, fetchVerifiedDocument, type DocumentResult } from "@/lib/document";
import { checkPayment, docTokenFromHash, entryMessage, invoiceProblem, parseInvoiceId, payRoute, payToken, payWarnings, recordedEntryIds, remaining } from "@/lib/pay";
import { explorerTx, HUB_CHAIN_ID, SPOKE_CHAIN_ID } from "@tpl/shared/contracts";
import { formatToken, shortAddress } from "@tpl/shared/format";
import { invoiceLabel, type Entry, type Invoice } from "@tpl/shared/invoices";
import { chainName } from "@tpl/shared/policy";
import { tokenByAddress, type Token } from "@tpl/shared/tokens";

const box = "grid gap-3 rounded-md border border-black/10 p-4 text-sm dark:border-white/15";
const input = "rounded-md border border-black/15 p-2 dark:border-white/20";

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
  if (id === null) return <p className="text-sm text-red-600">&ldquo;{idText}&rdquo; is not an invoice number.</p>;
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
        <h1 className="text-xl font-semibold">Invoice #{id.toString()}</h1>
        <ConnectButton chainId={payChainId} />
      </div>
      {error && <p className="text-sm text-red-600">Couldn&apos;t read the invoice from the chain. Try again in a moment.</p>}
      {!error && (!invoice || now === undefined) && <p className="text-sm opacity-70">Reading the invoice from the chain…</p>}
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
  const money = (amount: bigint) => (token ? `${formatToken(amount, token.decimals)} ${token.symbol}` : `${amount} units`);

  if (invoice.status === 0) return <p className="text-sm">{problem}</p>;
  return (
    <>
      <section className={box}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-medium">{money(invoice.amount)}</span>
          <span className="rounded bg-black/5 px-2 py-0.5 text-xs dark:bg-white/10" data-testid="invoice-status">
            {invoiceLabel(invoice, now)}
          </span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="opacity-70">Paid</dt>
          <dd>
            {money(invoice.paid)} of {money(invoice.amount)}
          </dd>
          <dt className="opacity-70">Due</dt>
          <dd>{day(invoice.dueDate)} (UTC)</dd>
          <dt className="opacity-70">Billed to</dt>
          <dd title={invoice.payer}>
            {invoice.payer === zeroAddress ? "any payer the treasury has approved" : shortAddress(invoice.payer)} on {chainName(invoice.payerChain)}
          </dd>
          <dt className="opacity-70">Paid into</dt>
          <dd title={ESCROW.address}>the treasury&apos;s escrow contract {shortAddress(ESCROW.address)}</dd>
        </dl>
      </section>
      <DocumentPanel invoiceId={invoice.id} docHash={invoice.docHash} token={docToken} />
      {paid && <PaidNotice paid={paid} />}
      {fromBase && tokenToPay && problem === null && <OnTheWay payments={travelling.payments ?? []} token={tokenToPay} />}
      {problem ? (
        <p className="text-sm">{problem}</p>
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
          <p className={travelling.error ? "text-sm text-red-600" : "text-sm opacity-70"}>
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
      {entries.length > 0 && (
        <section className={box}>
          <h2 className="font-medium">Payments on this invoice</h2>
          <ul className="grid gap-2">
            {entries.map((entry) => (
              <li key={entry.id.toString()} data-testid={`entry-${entry.id}`}>
                <span className="font-mono">{shortAddress(entry.payer)}</span> paid {money(entry.amount)}: {entryMessage(entry)}{" "}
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
  if (docHash === zeroHash) body = <p className="opacity-70">This invoice has no document.</p>;
  else if (!token) body = <p className="opacity-70">This invoice has a document. Ask the sender for the full pay link to see it.</p>;
  else if (API_URL === "") body = <p className="opacity-70">This page isn&apos;t set up to show documents.</p>;
  else if (!result) body = <p className="opacity-70">Checking the document…</p>;
  else if (!result.ok) body = <p className="text-red-600">{result.reason}</p>;
  else
    body = (
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-green-700 dark:text-green-400">Verified: it matches the hash on the invoice.</span>
        {result.url && (
          <a className="rounded-md border border-black/15 px-3 py-1 dark:border-white/20" href={result.url} download={result.filename}>
            Download {result.filename}
          </a>
        )}
      </div>
    );

  return (
    <section className={box} data-testid="document">
      <h2 className="font-medium">Document</h2>
      {body}
    </section>
  );
}

type Paid = { messages: string[]; tx: Hex };
type Step = { state: "idle" } | { state: "busy"; label: string } | { state: "failed"; error: string };

/** What the payment's own transaction recorded, in plain words, with a link to it. */
function PaidNotice({ paid }: { paid: Paid }) {
  return (
    <section className={box} data-testid="pay-result">
      {paid.messages.map((m) => (
        <p key={m} className="text-green-700 dark:text-green-400">
          {m}
        </p>
      ))}
      {explorerTx(paid.tx) && (
        <a className="text-xs underline" href={explorerTx(paid.tx)} target="_blank" rel="noreferrer">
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
  const [amountText, setAmountText] = useState(() => formatUnits(remaining(invoice), token.decimals));
  const [step, setStep] = useState<Step>({ state: "idle" });
  const check = checkPayment(invoice, token, payer, amountText);
  const warnings = payWarnings(invoice, now);
  const needsApproval = check.ok && (allowance ?? 0n) < check.amount;

  async function pay() {
    if (!check.ok || !client) return;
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
      setStep({ state: "busy", label: `${needsApproval ? "Step 2 of 2: pay" : "Pay"} ${amountText} ${token.symbol} in your wallet…` });
      const payTx = await writeContract.mutateAsync({
        ...ESCROW,
        functionName: "payInvoice",
        args: [invoice.id, token.address, check.amount],
      });
      const receipt = await client.waitForTransactionReceipt({ hash: payTx });
      if (receipt.status !== "success") throw new Error("The payment failed on-chain.");
      const recorded = await Promise.all(
        recordedEntryIds(receipt.logs).map((entryId) => client.readContract({ ...ESCROW, functionName: "getEntry", args: [entryId] })),
      );
      setStep({ state: "idle" });
      onPaid({ messages: recorded.map(entryMessage), tx: payTx });
    } catch (e) {
      const message = e instanceof Error ? ((e as { shortMessage?: string }).shortMessage ?? e.message) : String(e);
      setStep({ state: "failed", error: message.split("\n")[0]! });
    }
  }

  const busy = step.state === "busy";
  return (
    <section className={box}>
      <h2 className="font-medium">Pay</h2>
      <label className="grid gap-1">
        <span className="opacity-70">Amount ({token.symbol})</span>
        <input className={input} inputMode="decimal" value={amountText} disabled={busy} onChange={(e) => setAmountText(e.target.value)} />
      </label>
      {warnings.map((w) => (
        <p key={w} className="text-amber-700 dark:text-amber-400">
          {w}
        </p>
      ))}
      {!check.ok && <p className="text-red-600">{check.error}</p>}
      <button
        className="w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
        disabled={!check.ok || busy}
        onClick={pay}
      >
        {busy ? step.label : `Pay ${amountText} ${token.symbol}`}
      </button>
      {check.ok && needsApproval && !busy && (
        <p className="text-xs opacity-70">Two confirmations: approve exactly this amount for the escrow, then pay.</p>
      )}
      {step.state === "failed" && <p className="text-red-600">{step.error}</p>}
    </section>
  );
}

"use client";

import { useState } from "react";
import { zeroAddress, zeroHash, type Address } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { Card } from "@/components/Card";
import { REGISTRY } from "@/hooks/useInvoices";
import { canCancel, entriesByInvoice, entryStateName, INVOICE_LIMIT, invoiceLabel, reasonText, type Entry, type Invoice } from "@/lib/invoices";
import { shortReason } from "@/lib/logScan";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { formatToken, shortAddress } from "@tpl/shared/format";
import { chainName } from "@tpl/shared/policy";
import { tokenByAddress } from "@tpl/shared/tokens";

function money(amount: bigint, token: Address): string {
  const t = tokenByAddress(token);
  return t ? `${formatToken(amount, t.decimals)} ${t.symbol}` : `${amount} units of ${shortAddress(token)}`;
}

function day(seconds: bigint): string {
  return new Date(Number(seconds) * 1000).toISOString().slice(0, 10);
}

/**
 * The newest invoices with the money paid against each (W7): every escrow entry, its payer, amount and state
 * (CLEARED, FLAGGED, AWAITING_VERDICT…) and why it was flagged. Read-only for everyone; the issuer can cancel an
 * invoice while nothing has been paid. Clearing, rejecting and settling entries come in W9.
 */
export function InvoiceList({
  invoices,
  entries,
  now,
  count,
  error,
  onChanged,
}: {
  invoices: Invoice[] | undefined;
  entries: Entry[] | undefined;
  now: bigint | undefined;
  count: bigint | undefined;
  error: Error | null;
  onChanged: () => void;
}) {
  const { address } = useConnection();
  const grouped = entriesByInvoice(entries ?? []);
  const note = count !== undefined && count > BigInt(INVOICE_LIMIT) ? `newest ${INVOICE_LIMIT} of ${count}` : undefined;

  return (
    <Card title="Invoices" note={note} isPending={!error && (invoices === undefined || now === undefined)} error={error}>
      {invoices?.length === 0 && <p className="text-sm opacity-70">No invoices yet.</p>}
      <ul className="grid gap-4">
        {now !== undefined &&
          invoices?.map((invoice) => (
            <InvoiceRow
              key={invoice.id.toString()}
              invoice={invoice}
              entries={grouped.get(invoice.id) ?? []}
              now={now}
              account={address}
              onChanged={onChanged}
            />
          ))}
      </ul>
    </Card>
  );
}

function InvoiceRow({
  invoice,
  entries,
  now,
  account,
  onChanged,
}: {
  invoice: Invoice;
  entries: Entry[];
  now: bigint;
  account: Address | undefined;
  onChanged: () => void;
}) {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (!client) return;
    setBusy(true);
    setError(null);
    try {
      const hash = await writeContract.mutateAsync({ ...REGISTRY, functionName: "cancelInvoice", args: [invoice.id] });
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`cancelInvoice reverted (tx ${hash})`);
      onChanged();
    } catch (e) {
      setError(shortReason(e));
    } finally {
      setBusy(false);
    }
  }

  const payer =
    invoice.payer === zeroAddress ? `any active payee on ${chainName(invoice.payerChain)}` : `${shortAddress(invoice.payer)} on ${chainName(invoice.payerChain)}`;

  return (
    <li className="grid gap-2 rounded-md border border-black/10 p-4 text-sm dark:border-white/15" data-testid={`invoice-${invoice.id}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-medium">
          Invoice #{invoice.id.toString()}: {money(invoice.amount, invoice.token)}
        </h3>
        <span className="rounded bg-black/5 px-2 py-0.5 text-xs dark:bg-white/10">{invoiceLabel(invoice, now)}</span>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="opacity-70">Payer</dt>
        <dd title={invoice.payer}>{payer}</dd>
        <dt className="opacity-70">Paid</dt>
        <dd>
          {money(invoice.paid, invoice.token)} of {money(invoice.amount, invoice.token)}
        </dd>
        <dt className="opacity-70">Due</dt>
        <dd>{day(invoice.dueDate)} (UTC)</dd>
        <dt className="opacity-70">Issuer</dt>
        <dd title={invoice.issuer}>{shortAddress(invoice.issuer)}</dd>
        {invoice.needsVerdict && (
          <>
            <dt className="opacity-70">Verdict</dt>
            <dd>a CLEARER checks each payment first</dd>
          </>
        )}
        <dt className="opacity-70">Document</dt>
        <dd className="break-all">{invoice.docHash === zeroHash ? "none" : invoice.docHash}</dd>
      </dl>
      {entries.length > 0 && (
        <table className="w-full text-left text-xs">
          <thead className="opacity-70">
            <tr>
              <th className="py-1 font-normal">Entry</th>
              <th className="py-1 font-normal">From</th>
              <th className="py-1 font-normal">Amount</th>
              <th className="py-1 font-normal">State</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id.toString()} className="border-t border-black/5 dark:border-white/10">
                <td className="py-1">#{entry.id.toString()}</td>
                <td className="py-1" title={entry.payer}>
                  {shortAddress(entry.payer)}
                  {entry.sourceChain !== invoice.payerChain && ` (${chainName(entry.sourceChain)})`}
                </td>
                <td className="py-1">{money(entry.amount, entry.token)}</td>
                <td className="py-1">
                  {entryStateName(entry.state)}
                  {reasonText(entry.reason) && `: ${reasonText(entry.reason)}`}
                  {entry.frozen && " (frozen)"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {canCancel(invoice, account) && (
        <button
          className="w-fit rounded-md border border-black/15 px-3 py-1 disabled:opacity-50 dark:border-white/20"
          disabled={busy}
          onClick={cancel}
        >
          {busy ? "Waiting for your wallet…" : "Cancel invoice"}
        </button>
      )}
      {error && <p className="text-red-600">{error}</p>}
    </li>
  );
}

"use client";

import { useState } from "react";
import { zeroAddress, zeroHash, type Address } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { etherscanLink, SENT, useToast } from "@tpl/ui/molecules/Toasts";
import { REGISTRY } from "@/hooks/useInvoices";
import { canCancel, entriesByInvoice, entryStateName, INVOICE_LIMIT, invoiceLabel, reasonText, type Entry, type Invoice } from "@/lib/invoices";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { formatDay, shortAddress } from "@tpl/shared/format";
import { chainName } from "@tpl/shared/policy";
import { formatMoney } from "@tpl/shared/tokens";
import { shortReason } from "@tpl/shared/errors";
import { Button } from "@tpl/ui/atoms/Button";
import { ErrorText } from "@tpl/ui/atoms/ErrorText";
import { Tag, type Tone } from "@tpl/ui/atoms/Tag";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Quiet } from "@tpl/ui/molecules/Section";

/** The labels that need a colour; the rest stay grey. */
const LABEL_TONE: Record<string, Tone> = { Paid: "ok", Overdue: "warn" };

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
    <Quiet title="Invoices" note={note} isPending={!error && (invoices === undefined || now === undefined)} error={error}>
      {invoices?.length === 0 && <p className="text-sm text-muted-foreground">No invoices yet.</p>}
      <ul className="grid">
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
    </Quiet>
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
  const startToast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (!client) return;
    setBusy(true);
    setError(null);
    const progress = startToast();
    try {
      const hash = await writeContract.mutateAsync({ ...REGISTRY, functionName: "cancelInvoice", args: [invoice.id] });
      progress.update(SENT);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`cancelInvoice reverted (tx ${hash})`);
      progress.done(`Invoice #${invoice.id} is cancelled.`, etherscanLink(hash));
      onChanged();
    } catch (e) {
      setError(shortReason(e));
      progress.fail("The invoice was not cancelled.");
    } finally {
      setBusy(false);
    }
  }

  const payer =
    invoice.payer === zeroAddress ? (
      `any active payee on ${chainName(invoice.payerChain)}`
    ) : (
      <>
        <AddressLink address={invoice.payer} chain={invoice.payerChain} /> on {chainName(invoice.payerChain)}
      </>
    );

  const label = invoiceLabel(invoice, now);
  return (
    <li className="grid gap-3 border-t border-border py-4 text-sm" data-testid={`invoice-${invoice.id}`}>
      <div className="grid grid-cols-2 items-center gap-x-4 gap-y-1 md:grid-cols-[3rem_1.2fr_1.6fr_1fr_1.2fr_9rem]">
        <span className="text-muted-foreground">#{invoice.id.toString()}</span>
        <strong className="font-semibold">{formatMoney(invoice.amount, invoice.token)}</strong>
        <span title={invoice.payer}>{payer}</span>
        <span className="text-muted-foreground">Due {formatDay(invoice.dueDate)}</span>
        <Tag tone={LABEL_TONE[label]}>{label}</Tag>
        <span className="md:justify-self-end">
          {canCancel(invoice, account) && (
            <Button kind="quiet" busy={busy} onClick={cancel}>
              {busy ? "Waiting…" : "Cancel invoice"}
            </Button>
          )}
        </span>
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground md:pl-16">
        <span>
          {formatMoney(invoice.paid, invoice.token)} of {formatMoney(invoice.amount, invoice.token)} received
        </span>
        <span title={invoice.issuer}>
          issued by <AddressLink address={invoice.issuer} />
        </span>
        {invoice.needsVerdict && <span>a clearer checks each payment first</span>}
        <span title={invoice.docHash === zeroHash ? undefined : invoice.docHash}>
          {invoice.docHash === zeroHash ? "no document" : `document ${shortAddress(invoice.docHash)}`}
        </span>
      </p>
      {entries.length > 0 && (
        <div className="overflow-x-auto md:pl-16">
          <table className="data-table">
            <thead>
              <tr>
                <th>Payment</th>
                <th>From</th>
                <th>Amount</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id.toString()}>
                  <td>#{entry.id.toString()}</td>
                  <td title={entry.payer}>
                    <AddressLink address={entry.payer} chain={entry.sourceChain} />
                    {entry.sourceChain !== invoice.payerChain && ` (${chainName(entry.sourceChain)})`}
                  </td>
                  <td>{formatMoney(entry.amount, entry.token)}</td>
                  <td>
                    {entryStateName(entry.state)}
                    {reasonText(entry.reason) && `: ${reasonText(entry.reason)}`}
                    {entry.frozen && " (frozen)"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

"use client";

import { useConnection } from "wagmi";

import { entriesByInvoice, type Entry, type Invoice, INVOICE_LIMIT } from "@/lib/invoices";

import { InvoiceRow } from "@/components/invoices/InvoiceRow";
import { Quiet } from "@tpl/ui/molecules/Section";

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

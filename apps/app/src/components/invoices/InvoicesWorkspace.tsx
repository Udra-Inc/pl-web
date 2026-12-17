"use client";

import { CreateInvoiceForm } from "@/components/invoices/CreateInvoiceForm";
import { InvoiceList } from "@/components/invoices/InvoiceList";
import { useInvoices } from "@/hooks/useInvoices";

/** The invoices page (W7): create, then the list. One read of the chain feeds both. */
export function InvoicesWorkspace() {
  const { invoices, entries, now, count, error, refresh } = useInvoices();
  return (
    <>
      <CreateInvoiceForm now={now} onCreated={refresh} />
      <InvoiceList invoices={invoices} entries={entries} now={now} count={count} error={error} onChanged={refresh} />
    </>
  );
}

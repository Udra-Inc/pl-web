"use client";

import { useInvoices } from "@/hooks/useInvoices";
import { useAccess } from "@/hooks/useMyRoles";

import { CreateInvoiceForm } from "@/components/invoices/CreateInvoiceForm";
import { InvoiceList } from "@/components/invoices/InvoiceList";

/** The invoices page (W7): create (operators, W12), then the list. One read of the chain feeds both. */
export function InvoicesWorkspace() {
  const { invoices, entries, now, count, error, refresh } = useInvoices();
  const { access } = useAccess();
  return (
    <>
      {access.invoice && <CreateInvoiceForm now={now} onCreated={refresh} />}
      <InvoiceList invoices={invoices} entries={entries} now={now} count={count} error={error} onChanged={refresh} />
    </>
  );
}

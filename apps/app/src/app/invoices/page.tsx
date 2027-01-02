import type { Metadata } from "next";

import { InvoicesWorkspace } from "@/components/invoices/InvoicesWorkspace";
import { Page } from "@/components/shell/Page";

export const metadata: Metadata = { title: "Invoices" };

export default function InvoicesPage() {
  return (
    <Page membersOnly title="Invoices">
      <InvoicesWorkspace />
    </Page>
  );
}

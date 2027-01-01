import type { Metadata } from "next";

import { PaymentsWorkspace } from "@/components/payments/PaymentsWorkspace";
import { Page } from "@/components/shell/Page";

export const metadata: Metadata = { title: "Payments" };

export default function PaymentsPage() {
  return (
    <Page membersOnly title="Payments">
      <PaymentsWorkspace />
    </Page>
  );
}

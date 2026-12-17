import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { InvoicesWorkspace } from "@/components/invoices/InvoicesWorkspace";

export const metadata: Metadata = { title: "Invoices · Treasury Policy Layer" };

export default function InvoicesPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <Header />
      <p className="text-sm opacity-80">
        An operator sends an invoice to a customer. The customer pays into Escrow, which checks the payer, token, due date and sanctions list.
      </p>
      <ul className="text-sm opacity-80">
        <li><strong>Valid payment:</strong> CLEARED and ready for the Safe to collect.</li>
        <li><strong>Invalid payment:</strong> FLAGGED for approver review.</li>
        <li><strong>Documents:</strong> Only the document&apos;s hash is stored on-chain; the actual document stays off-chain.</li>
      </ul>
      <InvoicesWorkspace />
    </main>
  );
}

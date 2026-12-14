import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { ApprovePanel } from "@/components/payments/ApprovePanel";
import { ExecutePanel } from "@/components/payments/ExecutePanel";
import { ProposeForm } from "@/components/payments/ProposeForm";

export const metadata: Metadata = { title: "Payments · Treasury Policy Layer" };

export default function PaymentsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <Header />
      <p className="text-sm opacity-80">
        A payment above the auto limit needs approvals: the operator proposes, approvers check and sign, then anyone
        executes. Until the signature service (B1) exists, packages are passed on by copy and paste.
      </p>
      <ProposeForm />
      <ApprovePanel />
      <ExecutePanel />
    </main>
  );
}

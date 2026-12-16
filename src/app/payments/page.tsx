import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { PaymentsWorkspace } from "@/components/payments/PaymentsWorkspace";

export const metadata: Metadata = { title: "Payments · Treasury Policy Layer" };

export default function PaymentsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <Header />
      <p className="text-sm opacity-80">
        A payment above the auto limit needs approvals: the operator proposes, approvers check and sign, then anyone
        executes. Proposals and approvals are shared through the signature service; it can&apos;t move money (the
        contracts check every signature again), and copy and paste still works when it is down.
      </p>
      <PaymentsWorkspace />
    </main>
  );
}

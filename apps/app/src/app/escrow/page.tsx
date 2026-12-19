import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { EscrowWorkspace } from "@/components/escrow/EscrowWorkspace";

export const metadata: Metadata = { title: "Escrow · Treasury Policy Layer" };

export default function EscrowPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <Header />
      <p className="text-sm opacity-80">
        Payments the escrow held for a person: a wrong payer, a late payment, a compliance check. Two approvers decide
        each one (maker-checker): one signs a clear or reject decision, a second checks it and submits it. Cleared money
        then moves to the Safe.
      </p>
      <EscrowWorkspace />
    </main>
  );
}

import type { Metadata } from "next";
import { Refunds } from "@/components/Refunds";

export const metadata: Metadata = { title: "Your refunds" };

export default function RefundsPage() {
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-4 p-6">
      <Refunds />
    </main>
  );
}

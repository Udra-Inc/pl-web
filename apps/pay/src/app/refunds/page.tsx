import type { Metadata } from "next";

import { Refunds } from "@/components/refunds/Refunds";

export const metadata: Metadata = { title: "Your refunds" };

export default function RefundsPage() {
  return (
    <main className="mx-auto grid w-full max-w-4xl content-start gap-6 px-5 pt-8 pb-16">
      <Refunds />
    </main>
  );
}

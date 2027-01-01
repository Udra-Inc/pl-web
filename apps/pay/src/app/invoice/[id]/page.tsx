import type { Metadata } from "next";

import { InvoicePay } from "@/components/invoice/InvoicePay";

export const metadata: Metadata = { title: "Pay an invoice" };

/** `/invoice/12#doc=…`: the page a pay link opens (W8). The document token in the fragment never reaches this server. */
export default async function InvoicePage({ params }: PageProps<"/invoice/[id]">) {
  const { id } = await params;
  return (
    <main className="mx-auto grid w-full max-w-4xl content-start gap-6 px-5 pt-8 pb-16">
      <InvoicePay idText={id} />
    </main>
  );
}

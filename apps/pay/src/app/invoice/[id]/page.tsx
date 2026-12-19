import type { Metadata } from "next";
import { InvoicePay } from "@/components/InvoicePay";

export const metadata: Metadata = { title: "Pay an invoice" };

/** `/invoice/12#doc=…`: the page a pay link opens (W8). The document token in the fragment never reaches this server. */
export default async function InvoicePage({ params }: PageProps<"/invoice/[id]">) {
  const { id } = await params;
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-4 p-6">
      <InvoicePay idText={id} />
    </main>
  );
}

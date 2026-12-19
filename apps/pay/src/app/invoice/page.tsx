import { redirect } from "next/navigation";

/** The front page's form submits `?id=12`; send it to `/invoice/12`. Anything else goes back to the front page. */
export default async function InvoiceLookup({ searchParams }: PageProps<"/invoice">) {
  const { id } = await searchParams;
  const text = typeof id === "string" ? id.trim() : "";
  redirect(/^[1-9]\d{0,77}$/.test(text) ? `/invoice/${text}` : "/");
}

import type { Metadata } from "next";
import Link from "next/link";

import { NotFound } from "@tpl/ui/molecules/NotFound";

export const metadata: Metadata = { title: "Page not found" };

export default function PageNotFound() {
  return (
    <NotFound title="Page not found">
      <p className="leading-relaxed text-muted-foreground">
        There is nothing at this address. Open the pay link you were sent again, or look up the invoice by its number.
      </p>
      <Link href="/" className="btn">
        Find your invoice
      </Link>
    </NotFound>
  );
}

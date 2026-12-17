import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pay an invoice",
  description: "Pay a Treasury Policy Layer invoice",
};

/**
 * The payer-facing app (D66): its own origin in production (`pay.`), its own minimal dependencies, and no code from the
 * internal app; only `@tpl/shared` (addresses, chain config, formatting, security headers). Invoices arrive in W8.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { CatLogo } from "@tpl/ui/atoms/Cat";
import "./globals.css";
import { Toasts } from "@tpl/ui/molecules/Toasts";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: { default: "Pay an invoice | Udra Treasury Layer", template: "%s | Udra Treasury Layer" },
  description: "Pay an Udra Treasury Layer invoice",
};

/**
 * The payer-facing app (D66): its own origin in production (`pay.`), its own minimal dependencies, and no code from the
 * internal app; only `@tpl/shared` (addresses, chain config, formatting, invoices, security headers). W8: invoice
 * pages and its own wallet setup (Reown AppKit, a separate instance from the internal app's).
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <header className="pt-6">
          <nav aria-label="Main" className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 text-sm">
            <Link href="/" className="flex items-center gap-3 text-base font-semibold">
              <CatLogo className="size-8" />
              Udra Treasury Layer
            </Link>
            <Link href="/refunds" className="text-muted-foreground transition-colors hover:text-foreground">
              Refunds
            </Link>
          </nav>
        </header>
        <Providers>
          <Toasts>{children}</Toasts>
        </Providers>
      </body>
    </html>
  );
}

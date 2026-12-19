import Link from "next/link";
import { ConnectButton } from "@/components/ConnectButton";

/** Title, navigation and the wallet button, shared by every page. */
export function Header() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-baseline gap-5">
        <h1 className="text-xl font-semibold">Treasury Policy Layer</h1>
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="underline-offset-4 hover:underline">
            Dashboard
          </Link>
          <Link href="/payments" className="underline-offset-4 hover:underline">
            Payments
          </Link>
          <Link href="/invoices" className="underline-offset-4 hover:underline">
            Invoices
          </Link>
          <Link href="/escrow" className="underline-offset-4 hover:underline">
            Escrow
          </Link>
        </nav>
      </div>
      <ConnectButton />
    </header>
  );
}

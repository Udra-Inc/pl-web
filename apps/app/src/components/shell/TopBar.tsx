"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAccess } from "@/hooks/useMyRoles";

import { abilities, pagesFor, roleNames } from "@/lib/access";

import { ConnectButton } from "@/components/shell/ConnectButton";
import { CatLogo } from "@tpl/ui/atoms";

/** The name, the pages this wallet's role may open, the role itself, and the wallet (W12, D89). */
export function TopBar() {
  const path = usePathname();
  const { address, roles, error, access, isLoading } = useAccess();

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 pt-6 sm:px-10">
      <Link href="/" className="flex items-center gap-3 text-lg font-semibold">
        <CatLogo />
        Udra Treasury Layer
      </Link>
      <nav aria-label="Main" className="order-last flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
        {pagesFor(access).map(({ href, label }) => {
          const current = path === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`border-b-3 px-2.5 py-2.5 text-sm transition-colors sm:px-4 ${
                current ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p aria-label="Your role" data-testid="my-role" title={roles ? abilities(access).join(", ") : undefined} className="font-semibold">
          {error
            ? "Couldn't read your roles"
            : isLoading
              ? "Reading your roles…"
              : address && roles
                ? roleNames(roles).join(" and ") || "No treasury role"
                : ""}
        </p>
        <ConnectButton />
      </div>
    </header>
  );
}

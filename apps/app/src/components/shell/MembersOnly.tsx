"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/Card";
import { Cat } from "@tpl/ui/atoms/Cat";
import { useAccess } from "@/hooks/useMyRoles";

/** Shows the page to wallets with a treasury role. Only the screen is held back: chain data is public anyway (W12). */
export function MembersOnly({ children }: { children: ReactNode }) {
  const { address, access, isLoading, error } = useAccess();
  if (access.member) return children;
  if (error) return <Card title="Your roles" error={error} />;
  if (isLoading) return <Card title="Your roles" isPending />;
  return (
    <section className="panel with-cat relative w-full max-w-2xl justify-self-center p-10 pt-16">
      <Cat awake />
      <h2 className="text-2xl font-semibold">{address ? "This wallet has no treasury role" : "Connect your team wallet"}</h2>
      <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
        {address
          ? "Switch to a wallet that is an operator, approver or clearer. The Safe owners give out roles."
          : "This page is for the treasury team. What you see depends on your wallet's role."}
      </p>
    </section>
  );
}

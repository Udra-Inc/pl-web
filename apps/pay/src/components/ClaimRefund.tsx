"use client";

import { useState } from "react";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { SENT, useToast } from "@tpl/ui/molecules/Toasts";
import { ESCROW } from "@/hooks/useInvoice";
import { HUB_SELECTOR } from "@/lib/hub";
import { canClaim } from "@/lib/refunds";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { formatToken } from "@tpl/shared/format";
import type { Entry } from "@tpl/shared/invoices";
import { tokenByAddress } from "@tpl/shared/tokens";

/** "Claim N USDC back" for the connected payer's own rejected payment (`Escrow.claimRefund`, W10). Nothing otherwise. */
export function ClaimRefund({ entry, onClaimed }: { entry: Entry; onClaimed: () => void }) {
  const { address, chainId } = useConnection();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const startToast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canClaim(entry, address, HUB_SELECTOR)) return null;
  const token = tokenByAddress(entry.token);
  const amount = token ? `${formatToken(entry.amount, token.decimals)} ${token.symbol}` : `${entry.amount} units`;

  async function claim() {
    if (!client) return;
    setBusy(true);
    setError(null);
    const progress = startToast();
    try {
      const hash = await writeContract.mutateAsync({ ...ESCROW, functionName: "claimRefund", args: [entry.id] });
      progress.update(SENT);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The refund failed on-chain.");
      progress.done("The money is back in your wallet.");
      onClaimed();
    } catch (e) {
      const message = e instanceof Error ? ((e as { shortMessage?: string }).shortMessage ?? e.message) : String(e);
      setError(message.split("\n")[0]!);
      progress.fail("The refund was not claimed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-grid gap-1">
      <button className="btn" aria-busy={busy} disabled={busy || chainId !== HUB_CHAIN_ID} onClick={claim}>
        {busy ? "Waiting for your wallet…" : `Claim ${amount} back`}
      </button>
      {chainId !== HUB_CHAIN_ID && <span className="text-xs text-destructive">Switch your wallet to the invoice&apos;s chain.</span>}
      {error && <span className="text-xs text-destructive">{error}</span>}
    </span>
  );
}

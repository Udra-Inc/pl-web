"use client";

import { useConnection, usePublicClient, useWriteContract } from "wagmi";

import { useTransaction } from "@tpl/ui/hooks/useTransaction";
import { ESCROW } from "@/hooks/useInvoice";

import { HUB_SELECTOR } from "@/lib/hub";
import { canClaim } from "@/lib/refunds";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import type { Entry } from "@tpl/shared/invoices";
import { formatMoney } from "@tpl/shared/tokens";

import { Button } from "@tpl/ui/atoms/Button";
import { ErrorText } from "@tpl/ui/atoms/ErrorText";

/** "Claim N USDC back" for the connected payer's own rejected payment (`Escrow.claimRefund`, W10). Nothing otherwise. */
export function ClaimRefund({ entry, onClaimed }: { entry: Entry; onClaimed: () => void }) {
  const { address, chainId } = useConnection();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const { busy, error, run } = useTransaction();

  if (!canClaim(entry, address, HUB_SELECTOR)) return null;
  const amount = formatMoney(entry.amount, entry.token);

  async function claim() {
    if (!client) return;
    await run({ failed: "The refund was not claimed." }, async (tx) => {
      const hash = await writeContract.mutateAsync({ ...ESCROW, functionName: "claimRefund", args: [entry.id] });
      await tx.confirm(client, hash, "The refund failed on-chain.");
      tx.done("The money is back in your wallet.");
      onClaimed();
    });
  }

  return (
    <div className="inline-grid gap-1">
      <Button busy={busy} disabled={chainId !== HUB_CHAIN_ID} onClick={claim}>
        {busy ? "Waiting for your wallet…" : `Claim ${amount} back`}
      </Button>
      {chainId !== HUB_CHAIN_ID && <ErrorText className="text-xs">Switch your wallet to the invoice&apos;s chain.</ErrorText>}
      <ErrorText className="text-xs">{error}</ErrorText>
    </div>
  );
}

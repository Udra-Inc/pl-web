"use client";

import { useConnection, usePublicClient, useWriteContract } from "wagmi";

import { ESCROW } from "@/hooks/useInvoices";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import { settleableIds } from "@/lib/escrowDecisions";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import type { Entry } from "@tpl/shared/invoices";
import { formatMoney } from "@tpl/shared/tokens";

import { Button, ErrorText } from "@tpl/ui/atoms";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Quiet } from "@tpl/ui/molecules/Section";
import { etherscanLink } from "@tpl/ui/molecules/Toasts";

/** CLEARED payments go to the Safe with one `settle` call (anyone may send it: the money can only go to the Safe). */
export function SettleCard({ entries, onSettled }: { entries: Entry[]; onSettled: () => void }) {
  const { address } = useConnection();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const { busy, error, run } = useTransaction();
  const ids = settleableIds(entries);
  const cleared = entries.filter((entry) => ids.includes(entry.id));

  async function settle() {
    if (!client) return;
    await run({ failed: "Nothing was moved or changed." }, async (tx) => {
      const hash = await writeContract.mutateAsync({ ...ESCROW, functionName: "settle", args: [ids] });
      await tx.confirm(client, hash, `settle failed on-chain (tx ${hash})`);
      tx.done(ids.length === 1 ? "The payment is in the Safe." : `${ids.length} payments are in the Safe.`, etherscanLink(hash));
      onSettled();
    });
  }

  return (
    <Quiet title="Cleared">
      <div className="grid gap-3 text-sm">
        {cleared.length === 0 ? (
          <p className="text-muted-foreground">No cleared payments waiting.</p>
        ) : (
          <ul className="grid gap-1">
            {cleared.map((entry) => (
              <li key={entry.id.toString()} data-testid={`cleared-${entry.id}`}>
                Payment #{entry.id.toString()}: {formatMoney(entry.amount, entry.token)} from{" "}
                <AddressLink address={entry.payer} chain={entry.sourceChain} />
              </li>
            ))}
          </ul>
        )}
        {cleared.length > 0 && (
          <Button busy={busy} disabled={!address} onClick={settle}>
            {busy ? "Waiting for your wallet…" : `Move ${cleared.length} payment${cleared.length === 1 ? "" : "s"} to the Safe`}
          </Button>
        )}
        <ErrorText>{error}</ErrorText>
      </div>
    </Quiet>
  );
}

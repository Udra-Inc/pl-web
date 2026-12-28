"use client";

import { useState } from "react";
import { formatUnits, parseEventLogs, type Hex } from "viem";
import { useConnection, usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { ESCROW } from "@/hooks/useInvoices";
import { refundGas } from "@/lib/escrowDecisions";
import { shortReason } from "@/lib/logScan";
import { HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { ccipAdapterAbi, ccipAdapterAddress, escrowAbi } from "@tpl/shared/generated";
import type { Entry } from "@tpl/shared/invoices";
import { chainName } from "@tpl/shared/policy";

const ADAPTER = { address: ccipAdapterAddress[HUB_CHAIN_ID], abi: ccipAdapterAbi, chainId: HUB_CHAIN_ID } as const;

/**
 * Sends a rejected payment back to its payer on Base (`Escrow.refundCrossChain`, C54). Anyone may: the Escrow only pays the
 * recorded payer. The sender pays the CCIP fee, and the Escrow wants exactly the quoted amount, so it is read again
 * right before sending; if it still moved in between, the transaction fails and nothing happens.
 */
export function RefundToBase({ entry, onSent }: { entry: Entry; onSent: (messageId: Hex | undefined) => void }) {
  const { address, chainId } = useConnection();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quoteArgs = [entry.sourceChain, entry.payer, entry.id, entry.token, entry.amount] as const;
  const quote = useReadContract({ ...ADAPTER, functionName: "quoteRefund", args: quoteArgs, query: { refetchInterval: REFRESH_MS } });
  const paused = useReadContract({ ...ADAPTER, functionName: "isLanePaused", args: [entry.sourceChain], query: { refetchInterval: REFRESH_MS } });
  const destination = chainName(entry.sourceChain);

  async function refund() {
    if (!client || !address) return;
    setBusy(true);
    setError(null);
    try {
      const value = await client.readContract({ ...ADAPTER, functionName: "quoteRefund", args: quoteArgs });
      const call = { ...ESCROW, functionName: "refundCrossChain", args: [entry.id], value } as const;
      const gas = refundGas(await client.estimateContractGas({ ...call, account: address }));
      const hash = await writeContract.mutateAsync({ ...call, gas });
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The refund failed on-chain: nothing was sent. The fee may have moved; try again.");
      const [sent] = parseEventLogs({ abi: escrowAbi, eventName: "CrossChainRefundSent", logs: receipt.logs });
      onSent(sent?.args.messageId);
    } catch (e) {
      setError(shortReason(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="mt-1 grid gap-1">
      <button
        className="w-fit rounded-md border border-black/15 px-3 py-1 disabled:opacity-50 dark:border-white/20"
        disabled={!address || chainId !== HUB_CHAIN_ID || busy || quote.data === undefined || paused.data !== false}
        onClick={refund}
      >
        {busy ? "Waiting for your wallet…" : `Send back to ${destination}`}
      </button>
      {paused.data === true ? (
        <span className="text-xs text-amber-700 dark:text-amber-400">Sending to {destination} is paused: the refund waits until it reopens.</span>
      ) : (
        quote.data !== undefined && <span className="text-xs opacity-70">You pay the cross-chain fee: {formatUnits(quote.data, 18)} ETH.</span>
      )}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}

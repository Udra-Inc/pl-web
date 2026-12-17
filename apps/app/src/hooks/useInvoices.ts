import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useBlock, useReadContracts } from "wagmi";
import { HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { escrowAbi, escrowAddress, invoiceRegistryAbi, invoiceRegistryAddress } from "@tpl/shared/generated";
import { ENTRY_LIMIT, INVOICE_LIMIT, newestIds, type Entry, type Invoice } from "@/lib/invoices";

export const REGISTRY = { address: invoiceRegistryAddress[HUB_CHAIN_ID], abi: invoiceRegistryAbi, chainId: HUB_CHAIN_ID } as const;
export const ESCROW = { address: escrowAddress[HUB_CHAIN_ID], abi: escrowAbi, chainId: HUB_CHAIN_ID } as const;

/**
 * The newest invoices and escrow entries, read by id (W7): both contracts count what they hold, so two counters and
 * one batch of reads each replace an event scan, and the list always shows the current state (paid, CLEARED…). The
 * latest block's timestamp is "now", the clock the contracts use for due dates.
 */
export function useInvoices() {
  const queryClient = useQueryClient();
  const block = useBlock({ chainId: HUB_CHAIN_ID, query: { refetchInterval: REFRESH_MS } });
  const counts = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      { ...REGISTRY, functionName: "invoiceCount" },
      { ...ESCROW, functionName: "entryCount" },
    ],
  });
  const invoiceIds = counts.data ? newestIds(counts.data[0], INVOICE_LIMIT) : [];
  const entryIds = counts.data ? newestIds(counts.data[1], ENTRY_LIMIT) : [];

  const invoiceReads = useReadContracts({
    allowFailure: false,
    query: { enabled: invoiceIds.length > 0, refetchInterval: REFRESH_MS },
    contracts: invoiceIds.map((id) => ({ ...REGISTRY, functionName: "getInvoice", args: [id] }) as const),
  });
  const entryReads = useReadContracts({
    allowFailure: false,
    query: { enabled: entryIds.length > 0, refetchInterval: REFRESH_MS },
    contracts: entryIds.map((id) => ({ ...ESCROW, functionName: "getEntry", args: [id] }) as const),
  });

  const invoices: Invoice[] | undefined = counts.data
    ? invoiceIds.length === 0
      ? []
      : invoiceReads.data?.map((invoice, i) => ({ ...invoice, id: invoiceIds[i] }))
    : undefined;
  const entries: Entry[] | undefined = counts.data
    ? entryIds.length === 0
      ? []
      : entryReads.data?.map((entry, i) => ({ ...entry, id: entryIds[i] }))
    : undefined;

  /** Read everything again now, after a create or a cancel, instead of waiting for the next refresh. */
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === "readContracts" }),
    [queryClient],
  );

  return {
    invoices,
    entries,
    now: block.data?.timestamp,
    count: counts.data?.[0],
    error: counts.error ?? invoiceReads.error ?? entryReads.error ?? block.error,
    refresh,
  };
}

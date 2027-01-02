import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { type Address, erc20Abi } from "viem";
import { useBlock, useReadContract, useReadContracts } from "wagmi";

import { payRoute, payToken } from "@/lib/pay";
import { HUB_CHAIN_ID, REFRESH_MS, SPOKE_CHAIN_ID } from "@tpl/shared/contracts";
import { escrowAbi, escrowAddress, invoiceRegistryAbi, invoiceRegistryAddress, spokeGatewayAbi, spokeGatewayAddress } from "@tpl/shared/generated";
import { type Entry, ENTRY_LIMIT, type Invoice, newestIds } from "@tpl/shared/invoices";

export const REGISTRY = { address: invoiceRegistryAddress[HUB_CHAIN_ID], abi: invoiceRegistryAbi, chainId: HUB_CHAIN_ID } as const;
export const ESCROW = { address: escrowAddress[HUB_CHAIN_ID], abi: escrowAbi, chainId: HUB_CHAIN_ID } as const;
export const SPOKE = { address: spokeGatewayAddress[SPOKE_CHAIN_ID], abi: spokeGatewayAbi, chainId: SPOKE_CHAIN_ID } as const;

/**
 * One invoice as the payer sees it (W8): its fields, the payments recorded against it (from the newest escrow
 * entries, like the internal list), the chain's clock, and the connected wallet's balance and allowance for its token
 * on the chain it is paid from (Base for some invoices, W11b).
 */
export function useInvoice(id: bigint, account: Address | undefined) {
  const queryClient = useQueryClient();
  const block = useBlock({ chainId: HUB_CHAIN_ID, query: { refetchInterval: REFRESH_MS } });
  const invoiceRead = useReadContract({ ...REGISTRY, functionName: "getInvoice", args: [id], query: { refetchInterval: REFRESH_MS } });
  const invoice: Invoice | undefined = invoiceRead.data ? { ...invoiceRead.data, id } : undefined;

  const entryCount = useReadContract({ ...ESCROW, functionName: "entryCount", query: { refetchInterval: REFRESH_MS } });
  const entryIds = entryCount.data === undefined ? [] : newestIds(entryCount.data, ENTRY_LIMIT);
  const entryReads = useReadContracts({
    allowFailure: false,
    query: { enabled: entryIds.length > 0, refetchInterval: REFRESH_MS },
    contracts: entryIds.map((entryId) => ({ ...ESCROW, functionName: "getEntry", args: [entryId] }) as const),
  });
  const entries: Entry[] = (entryReads.data ?? [])
    .map((entry, i) => ({ ...entry, id: entryIds[i]! }))
    .filter((entry) => entry.invoiceId === id)
    .sort((a, b) => (a.id < b.id ? -1 : 1));

  const token = invoice && payToken(invoice)?.address;
  const paying = invoice && payRoute(invoice) === "spoke" ? SPOKE : ESCROW; // who pulls the tokens, and where
  const wallet = useReadContracts({
    allowFailure: false,
    query: { enabled: Boolean(account && token && invoice?.status === 1), refetchInterval: REFRESH_MS },
    contracts:
      account && token
        ? ([
            { address: token, abi: erc20Abi, functionName: "balanceOf", args: [account], chainId: paying.chainId },
            { address: token, abi: erc20Abi, functionName: "allowance", args: [account, paying.address], chainId: paying.chainId },
          ] as const)
        : [],
  });

  /** Read everything again now, after a payment, instead of waiting for the next refresh. */
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ predicate: (query) => ["readContract", "readContracts", "block"].includes(String(query.queryKey[0])) }),
    [queryClient],
  );

  return {
    invoice,
    entries,
    now: block.data?.timestamp,
    balance: wallet.data?.[0],
    allowance: wallet.data?.[1],
    error: invoiceRead.error ?? entryCount.error ?? entryReads.error ?? block.error,
    refresh,
  };
}

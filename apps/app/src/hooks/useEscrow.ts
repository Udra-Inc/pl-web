import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import type { Address } from "viem";
import { useBlock, useReadContract, useReadContracts } from "wagmi";

import { ESCROW, REGISTRY } from "@/hooks/useInvoices";

import { api, OPEN_DECISIONS_KEY } from "@/lib/api";
import { HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { type Entry, ENTRY_LIMIT, newestIds } from "@tpl/shared/invoices";

/**
 * What the escrow screens need (W9): the newest escrow payments, the issuer of each one's invoice (an issuer may not
 * decide, D57), the chain's clock, and the decisions waiting for a maker (from the API, untrusted: each one is checked
 * again in the browser before it can be submitted).
 */
export function useEscrow() {
  const queryClient = useQueryClient();
  const block = useBlock({ chainId: HUB_CHAIN_ID, query: { refetchInterval: REFRESH_MS } });
  const count = useReadContract({ ...ESCROW, functionName: "entryCount", query: { refetchInterval: REFRESH_MS } });
  const ids = count.data === undefined ? [] : newestIds(count.data, ENTRY_LIMIT);
  const entryReads = useReadContracts({
    allowFailure: false,
    query: { enabled: ids.length > 0, refetchInterval: REFRESH_MS },
    contracts: ids.map((id) => ({ ...ESCROW, functionName: "getEntry", args: [id] }) as const),
  });
  const entries: Entry[] | undefined =
    count.data === undefined ? undefined : ids.length === 0 ? [] : entryReads.data?.map((entry, i) => ({ ...entry, id: ids[i]! }));

  const invoiceIds = [...new Set((entries ?? []).map((entry) => entry.invoiceId).filter((id) => id !== 0n))];
  const invoiceReads = useReadContracts({
    allowFailure: false,
    query: { enabled: invoiceIds.length > 0, refetchInterval: REFRESH_MS },
    contracts: invoiceIds.map((id) => ({ ...REGISTRY, functionName: "getInvoice", args: [id] }) as const),
  });
  const issuers = new Map<bigint, Address>(invoiceReads.data?.map((invoice, i) => [invoiceIds[i]!, invoice.issuer]) ?? []);

  const decisions = useQuery({
    queryKey: OPEN_DECISIONS_KEY,
    queryFn: () => api!.listOpenDecisions(),
    enabled: api !== null,
    refetchInterval: REFRESH_MS,
  });

  /** Read everything again now, after a signature or a transaction. */
  const refresh = useCallback(
    () =>
      queryClient.invalidateQueries({
        predicate: (query) => ["readContract", "readContracts", "block", OPEN_DECISIONS_KEY[0]].includes(String(query.queryKey[0])),
      }),
    [queryClient],
  );

  return {
    entries,
    issuers,
    now: block.data?.timestamp,
    decisions: decisions.data,
    decisionsError: decisions.error,
    error: count.error ?? entryReads.error ?? invoiceReads.error ?? block.error,
    refresh,
  };
}

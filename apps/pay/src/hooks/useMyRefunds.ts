import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import type { Address } from "viem";
import { useReadContract, useReadContracts } from "wagmi";

import { ESCROW } from "@/hooks/useInvoice";

import { myRefunds } from "@/lib/refunds";
import { REFRESH_MS } from "@tpl/shared/contracts";
import { type Entry, ENTRY_LIMIT, newestIds } from "@tpl/shared/invoices";

/** The connected payer's rejected and refunded payments among the newest escrow entries (W10). */
export function useMyRefunds(account: Address | undefined) {
  const queryClient = useQueryClient();
  const count = useReadContract({ ...ESCROW, functionName: "entryCount", query: { enabled: Boolean(account), refetchInterval: REFRESH_MS } });
  const ids = count.data === undefined ? [] : newestIds(count.data, ENTRY_LIMIT);
  const reads = useReadContracts({
    allowFailure: false,
    query: { enabled: Boolean(account) && ids.length > 0, refetchInterval: REFRESH_MS },
    contracts: ids.map((id) => ({ ...ESCROW, functionName: "getEntry", args: [id] }) as const),
  });
  const entries: Entry[] | undefined =
    !account || count.data === undefined ? undefined : ids.length === 0 ? [] : reads.data?.map((entry, i) => ({ ...entry, id: ids[i]! }));

  const refresh = useCallback(
    () => queryClient.invalidateQueries({ predicate: (query) => ["readContract", "readContracts"].includes(String(query.queryKey[0])) }),
    [queryClient],
  );
  return { refunds: entries && account ? myRefunds(entries, account) : undefined, error: count.error ?? reads.error, refresh };
}

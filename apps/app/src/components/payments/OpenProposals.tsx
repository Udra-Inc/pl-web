"use client";

import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/Card";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { api, OPEN_PROPOSALS_KEY, type StoredProposal } from "@/lib/api";
import { shortAddress } from "@tpl/shared/format";

/** How often the list asks the service again: new proposals and approvals show up without a reload. */
const REFRESH_MS = 15_000;

/**
 * The shared list that replaces passing proposal packages around (B1b). Picking one fills the Approve and Execute
 * panels below, where it is checked exactly like a pasted package (the service is untrusted, 05c §3).
 */
export function OpenProposals({ onSelect }: { onSelect: (stored: StoredProposal) => void }) {
  const list = useQuery({
    queryKey: OPEN_PROPOSALS_KEY,
    queryFn: () => api!.listOpen(),
    enabled: api !== null,
    refetchInterval: REFRESH_MS,
  });

  if (!api) {
    return (
      <Card title="Open proposals" note="signature service">
        <p className="text-sm opacity-80">No signature service is set up (NEXT_PUBLIC_API_URL), so packages go by copy and paste.</p>
      </Card>
    );
  }

  return (
    <Card title="Open proposals" note="signature service">
      {list.isPending && <p className="text-sm opacity-70">Asking the signature service… (the first request may take a few seconds)</p>}
      {list.error && <p className="text-sm text-red-600">{list.error.message}</p>}
      {list.data && list.data.length === 0 && <p className="text-sm opacity-80">Nothing waiting. A new proposal shows up here as soon as it is submitted.</p>}
      {list.data && list.data.length > 0 && (
        <ul className="grid gap-3">
          {list.data.map((stored) => (
            <li key={stored.package.proposalId} className="grid gap-2 rounded-md border border-black/10 p-3 dark:border-white/15">
              <PaymentSummary calls={stored.package.calls} />
              <p className="text-xs opacity-70">
                Proposed by <span className="font-mono">{shortAddress(stored.package.proposal.proposer)}</span> ·{" "}
                {stored.approvals.length} approval{stored.approvals.length === 1 ? "" : "s"} so far ·{" "}
                {new Date(stored.createdAt).toLocaleString()}
              </p>
              <button className="w-fit rounded-md border border-black/15 px-3 py-1 text-sm dark:border-white/20" onClick={() => onSelect(stored)}>
                Review
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

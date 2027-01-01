"use client";

import { useQuery } from "@tanstack/react-query";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { api, OPEN_PROPOSALS_KEY, type StoredProposal } from "@/lib/api";
import { shortReason } from "@tpl/shared/errors";
import { Button } from "@tpl/ui/atoms/Button";
import { ErrorText } from "@tpl/ui/atoms/ErrorText";
import { Loading } from "@tpl/ui/atoms/Loading";
import { Tag } from "@tpl/ui/atoms/Tag";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Quiet } from "@tpl/ui/molecules/Section";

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
      <Quiet title="Open proposals">
        <p className="text-sm text-muted-foreground">No signature service is set up (NEXT_PUBLIC_API_URL), so packages go by copy and paste.</p>
      </Quiet>
    );
  }

  return (
    <Quiet title="Open proposals">
      {list.isPending && <Loading label="Asking the signature service…" />}
      {list.error && <ErrorText className="text-sm">{shortReason(list.error)}</ErrorText>}
      {list.data && list.data.length === 0 && (
        <p className="text-sm text-muted-foreground">Nothing waiting. A new proposal shows up here as soon as it is submitted.</p>
      )}
      {list.data && list.data.length > 0 && (
        <ul className="grid gap-3">
          {list.data.map((stored) => (
            <li key={stored.package.proposalId} className="row-item grid gap-2">
              <PaymentSummary calls={stored.package.calls} />
              <p className="text-xs text-muted-foreground">
                Proposed by{" "}
                <span className="font-mono">
                  <AddressLink address={stored.package.proposal.proposer} />
                </span>{" "}
                on {new Date(stored.createdAt).toLocaleString()}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <Button kind="quiet" onClick={() => onSelect(stored)}>
                  Review
                </Button>
                <Tag>
                  {stored.approvals.length} approval{stored.approvals.length === 1 ? "" : "s"} so far
                </Tag>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Quiet>
  );
}

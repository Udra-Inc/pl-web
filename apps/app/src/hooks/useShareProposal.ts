"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { api, OPEN_PROPOSALS_KEY, shareProposal } from "@/lib/api";
import type { ProposalPackage } from "@/lib/proposal";

export type Sharing = { state: "sharing" } | { state: "shared" } | { state: "failed"; error: string };

/** The last proposal made here, and sending it to the signature service so that the approvers find it in their list (B1b). */
export function useShareProposal() {
  const queryClient = useQueryClient();
  const [proposed, setProposed] = useState<ProposalPackage | null>(null);
  const [sharing, setSharing] = useState<Sharing | null>(null);

  async function share(pkg: ProposalPackage) {
    setProposed(pkg);
    if (!api) return;
    setSharing({ state: "sharing" });
    try {
      await shareProposal(api, pkg);
      setSharing({ state: "shared" });
      await queryClient.invalidateQueries({ queryKey: OPEN_PROPOSALS_KEY });
    } catch (e) {
      setSharing({ state: "failed", error: e instanceof Error ? e.message : String(e) });
    }
  }

  function forget() {
    setProposed(null);
    setSharing(null);
  }

  return { proposed, sharing, share, forget };
}

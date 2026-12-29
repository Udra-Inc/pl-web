"use client";

import { useState } from "react";
import { ApprovePanel } from "@/components/payments/ApprovePanel";
import { ExecutePanel } from "@/components/payments/ExecutePanel";
import { OpenProposals } from "@/components/payments/OpenProposals";
import { PayoutsCard } from "@/components/payments/PayoutsCard";
import { ProposeForm } from "@/components/payments/ProposeForm";
import { approvalsText, type StoredProposal } from "@/lib/api";
import { toJson } from "@/lib/proposal";

type Selection = { key: number; proposal: string; approvals: string };

/**
 * The payments page (W3 + B1b): propose, the shared list, approve, execute. Picking a proposal from the list fills the
 * Approve and Execute boxes with the same JSON a person would have pasted, so both panels keep a single checking path.
 */
export function PaymentsWorkspace() {
  const [selection, setSelection] = useState<Selection | null>(null);

  function select(stored: StoredProposal) {
    setSelection((previous) => ({
      key: (previous?.key ?? 0) + 1, // a new key remounts both panels with the new text
      proposal: toJson(stored.package),
      approvals: approvalsText(stored),
    }));
    document.getElementById("approve")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
      <ProposeForm />
      <OpenProposals onSelect={select} />
      <div id="approve" className="scroll-mt-6">
        <ApprovePanel key={`approve-${selection?.key ?? 0}`} initialProposal={selection?.proposal} />
      </div>
      <ExecutePanel
        key={`execute-${selection?.key ?? 0}`}
        initialProposal={selection?.proposal}
        initialApprovals={selection?.approvals}
      />
      <PayoutsCard />
    </>
  );
}

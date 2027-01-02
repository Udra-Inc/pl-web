"use client";

import { useState } from "react";
import type { Address } from "viem";

import { useAccess } from "@/hooks/useMyRoles";

import { approvalsText, type StoredProposal } from "@/lib/api";
import { toJson } from "@/lib/proposal";

import { ApprovePanel } from "@/components/payments/ApprovePanel";
import { BudgetStrip } from "@/components/payments/BudgetStrip";
import { ExecutePanel } from "@/components/payments/ExecutePanel";
import { OpenProposals } from "@/components/payments/OpenProposals";
import { PayoutsCard } from "@/components/payments/PayoutsCard";
import { ProposeForm } from "@/components/payments/ProposeForm";

type Picked = { key: number; proposal: string; approvals: string; signers?: Address[] };
const NOTHING: Picked = { key: 0, proposal: "", approvals: "" };

/**
 * The payments page (W3 + B1b): propose, the shared list, approve, execute. Picking a proposal from the list fills the
 * Approve and Execute panels with the same JSON a person would have pasted, so both keep a single checking path.
 * Each role gets only its own steps (W12). A panel empties itself when its step is done, and empties the other one too:
 * that one would show a proposal that has just changed.
 */
export function PaymentsWorkspace() {
  const { access } = useAccess();
  const [toApprove, setToApprove] = useState(NOTHING);
  const [toExecute, setToExecute] = useState(NOTHING);

  // A new key remounts the panel with the new text
  const pick = (picked: Omit<Picked, "key">) => (previous: Picked) => ({ ...picked, key: previous.key + 1 });

  function select(stored: StoredProposal) {
    const picked = pick({
      proposal: toJson(stored.package),
      approvals: approvalsText(stored),
      signers: stored.approvals.map((a) => a.signed.approval.approver),
    });
    setToApprove(picked);
    setToExecute(picked);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("review")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  }

  const execute = (
    <ExecutePanel
      key={`execute-${toExecute.key}`}
      initialProposal={toExecute.proposal}
      initialApprovals={toExecute.approvals}
      onExecuted={() => setToApprove(pick(NOTHING))}
    />
  );
  return (
    <>
      {access.propose && <ProposeForm />}
      <div className={`grid items-start gap-9 ${access.approve ? "lg:grid-cols-[15rem_minmax(0,1fr)]" : "lg:grid-cols-2"}`}>
        <OpenProposals onSelect={select} />
        <div id="review" className="min-w-0 scroll-mt-6">
          {access.approve ? (
            <ApprovePanel
              key={`approve-${toApprove.key}`}
              initialProposal={toApprove.proposal}
              signers={toApprove.signers}
              onApproved={() => setToExecute(pick(NOTHING))}
            />
          ) : (
            execute
          )}
        </div>
      </div>
      {access.approve && execute}
      {access.approve && !access.propose && <BudgetStrip />}
      <PayoutsCard />
    </>
  );
}

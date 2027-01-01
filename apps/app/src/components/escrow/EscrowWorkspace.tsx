"use client";

import { useState } from "react";
import { useConnection } from "wagmi";

import { useEscrow } from "@/hooks/useEscrow";
import { useMyRoles } from "@/hooks/useMyRoles";

import { api } from "@/lib/api";
import { needsDecision } from "@/lib/escrowDecisions";
import { shortReason } from "@tpl/shared/errors";
import { formatMoney } from "@tpl/shared/tokens";

import { HeldPayment } from "@/components/escrow/HeldPayment";
import { RejectedCard } from "@/components/escrow/RejectedCard";
import { SettleCard } from "@/components/escrow/SettleCard";
import { ErrorText } from "@tpl/ui/atoms";
import { Quiet } from "@tpl/ui/molecules/Section";
import { CatPanel } from "@tpl/ui/molecules/SplitPanel";

/**
 * The escrow screens (W9, maker-checker D57): payments the Escrow held for a person (FLAGGED, AWAITING_VERDICT), where
 * one APPROVER signs a decision and another submits it; then the CLEARED ones are moved into the Safe (`settle`).
 */
export function EscrowWorkspace() {
  const { address } = useConnection();
  const { roles } = useMyRoles(address);
  const { entries, issuers, now, decisions, decisionsError, error, refresh } = useEscrow();
  const waiting = (entries ?? []).filter(needsDecision).sort((a, b) => (a.id < b.id ? -1 : 1));
  const loading = !error && (entries === undefined || now === undefined);

  const [chosenId, setChosenId] = useState<bigint | null>(null);
  const chosen = waiting.find((entry) => entry.id === chosenId) ?? waiting[0]; // a decided one leaves the list: show the next

  return (
    <>
      <div className="grid items-start gap-9 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Quiet title="Held for a decision" isPending={loading} error={error}>
          {waiting.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing is held.</p>
          ) : (
            <div className="grid gap-2 text-sm">
              {waiting.map((entry) => (
                <button
                  key={entry.id.toString()}
                  data-testid={`held-${entry.id}`}
                  aria-pressed={entry === chosen}
                  onClick={() => setChosenId(entry.id)}
                  className={`grid gap-1 border-l-3 py-2.5 pl-4 text-left transition-colors ${
                    entry === chosen ? "border-primary font-semibold" : "border-border hover:border-muted-foreground"
                  }`}
                >
                  {formatMoney(entry.amount, entry.token)}
                  <span className="text-xs font-normal text-muted-foreground">
                    Payment #{entry.id.toString()}
                    {entry.invoiceId !== 0n && `, invoice #${entry.invoiceId}`}
                  </span>
                </button>
              ))}
            </div>
          )}
          {!api && <p className="text-sm text-warning">No signature service is configured: decisions can&apos;t be shared.</p>}
          {decisionsError && <ErrorText className="text-sm">Couldn&apos;t load shared decisions: {shortReason(decisionsError)}</ErrorText>}
        </Quiet>
        {chosen && now !== undefined ? (
          <HeldPayment
            key={chosen.id.toString()}
            entry={chosen}
            issuer={issuers.get(chosen.invoiceId)}
            decisions={(decisions ?? []).filter((d) => d.package.signed.decision.entryId === chosen.id)}
            account={address}
            roles={roles}
            now={now}
            onChanged={refresh}
          />
        ) : (
          entries && (
            <CatPanel className="min-h-56 content-center p-10">
              <h2 className="text-2xl font-semibold">Nothing needs a decision</h2>
              <p className="text-sm text-muted-foreground">Payments that don&apos;t fit their invoice wait here for two approvers.</p>
            </CatPanel>
          )
        )}
      </div>
      <div className="grid items-start gap-9 md:grid-cols-2">
        <SettleCard entries={entries ?? []} onSettled={refresh} />
        <RejectedCard entries={entries ?? []} onRefunded={refresh} />
      </div>
    </>
  );
}

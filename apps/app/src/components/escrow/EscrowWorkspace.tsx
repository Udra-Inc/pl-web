"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { zeroAddress, zeroHash, type Address, type Hex } from "viem";
import { useConnection, usePublicClient, useSignTypedData, useWriteContract } from "wagmi";
import { Card } from "@/components/Card";
import { RefundToBase } from "@/components/escrow/RefundToBase";
import { useEscrow } from "@/hooks/useEscrow";
import { ESCROW } from "@/hooks/useInvoices";
import { useMyRoles } from "@/hooks/useMyRoles";
import { api, ApiError, type StoredDecision } from "@/lib/api";
import { DECISION_ACTIONS, decisionTypedData, type Decision, type DecisionAction } from "@/lib/decision";
import {
  DECISION_LIFETIME_SECONDS,
  decisionPackage,
  decisionSummary,
  deciderProblems,
  entryProblem,
  makerProblems,
  needsDecision,
  reasonCode,
  refundableToSpoke,
  settleableIds,
  signedByChecker,
  stateName,
  type Roles,
} from "@/lib/escrowDecisions";
import { shortReason } from "@/lib/logScan";
import { randomNonce } from "@/lib/proposal";
import { ccipMessage, HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { formatToken, shortAddress } from "@tpl/shared/format";
import { reasonText, type Entry } from "@tpl/shared/invoices";
import { chainName, HUB_SELECTOR } from "@tpl/shared/policy";
import { tokenByAddress } from "@tpl/shared/tokens";

function money(amount: bigint, token: Address): string {
  const known = tokenByAddress(token);
  return known ? `${formatToken(amount, known.decimals)} ${known.symbol}` : `${amount} units of ${shortAddress(token)}`;
}

function time(seconds: bigint): string {
  return `${new Date(Number(seconds) * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

const button = "w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50";
const secondary = "w-fit rounded-md border border-black/15 px-3 py-1 disabled:opacity-50 dark:border-white/20";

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

  return (
    <>
      <Card title="Payments waiting for a decision" note="APPROVER" isPending={loading} error={error}>
        <div className="grid gap-4 text-sm">
          {!api && <p className="text-amber-700">No signature service is configured: decisions can&apos;t be shared.</p>}
          {decisionsError && <p className="text-red-600">Couldn&apos;t load shared decisions: {decisionsError.message}</p>}
          {entries && waiting.length === 0 && <p className="opacity-70">Nothing is waiting for a decision.</p>}
          {now !== undefined &&
            waiting.map((entry) => (
              <PaymentCard
                key={entry.id.toString()}
                entry={entry}
                issuer={issuers.get(entry.invoiceId)}
                decisions={(decisions ?? []).filter((d) => d.package.signed.decision.entryId === entry.id)}
                account={address}
                roles={roles}
                now={now}
                onChanged={refresh}
              />
            ))}
        </div>
      </Card>
      <SettleCard entries={entries ?? []} onSettled={refresh} />
      <RejectedCard entries={entries ?? []} onRefunded={refresh} />
    </>
  );
}

function PaymentCard({
  entry,
  issuer,
  decisions,
  account,
  roles,
  now,
  onChanged,
}: {
  entry: Entry;
  issuer: Address | undefined;
  decisions: StoredDecision[];
  account: Address | undefined;
  roles: Roles | undefined;
  now: bigint;
  onChanged: () => void;
}) {
  const why = reasonText(entry.reason);
  return (
    <article className="grid gap-3 rounded-md border border-black/10 p-4 dark:border-white/15" data-testid={`payment-${entry.id}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-medium">
          Payment #{entry.id.toString()}: {money(entry.amount, entry.token)}
        </h3>
        <span className="rounded bg-black/5 px-2 py-0.5 text-xs dark:bg-white/10">
          {stateName(entry)}
          {why && `: ${why}`}
        </span>
      </div>
      <p className="opacity-80">
        From <span className="font-mono">{entry.payer === zeroAddress ? "unknown" : shortAddress(entry.payer)}</span>
        {entry.sourceChain !== HUB_SELECTOR && <> on {chainName(entry.sourceChain)}</>}
        {entry.invoiceId !== 0n && <> for invoice #{entry.invoiceId.toString()}</>}
        {issuer && (issuer === zeroAddress ? <> (unknown invoice: there is no such number)</> : <> (issued by {shortAddress(issuer)})</>)}
      </p>
      {entry.frozen && <p className="text-red-600">Frozen: nothing may move this payment until the treasury unfreezes it.</p>}
      {decisions.map((stored) => (
        <SharedDecision key={stored.digest} stored={stored} entry={entry} issuer={issuer} account={account} roles={roles} now={now} onSubmitted={onChanged} />
      ))}
      {!entry.frozen && <SignDecision entry={entry} issuer={issuer} account={account} roles={roles} now={now} onShared={onChanged} />}
    </article>
  );
}

/** The checker's part: pick CLEAR or REJECT (with a reason), sign the EIP-712 Decision, share it through the API. */
function SignDecision({
  entry,
  issuer,
  account,
  roles,
  now,
  onShared,
}: {
  entry: Entry;
  issuer: Address | undefined;
  account: Address | undefined;
  roles: Roles | undefined;
  now: bigint;
  onShared: () => void;
}) {
  const signTypedData = useSignTypedData();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<DecisionAction | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  if (!account || !roles) return null;
  const problems = deciderProblems(account, roles, issuer);
  if (problems.length > 0) return <p className="opacity-70">{problems.join(" ")}</p>;
  const reject = reasonCode(reason);

  async function sign(action: DecisionAction) {
    if (!api || !account) return;
    const detail = action === "REJECT" ? (reject.ok ? reject.detail : null) : zeroHash;
    if (!detail) return;
    setBusy(action);
    setMessage(null);
    try {
      const decision: Decision = {
        entryId: entry.id,
        action,
        detail,
        checker: account,
        nonce: randomNonce(),
        deadline: now + DECISION_LIFETIME_SECONDS,
      };
      const signature = await signTypedData.mutateAsync(decisionTypedData(ESCROW.address, HUB_CHAIN_ID, decision));
      await api.postDecision(decisionPackage(ESCROW.address, HUB_CHAIN_ID, decision, signature));
      setMessage({ ok: true, text: "Signed and shared: another approver can now submit it." });
      onShared();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof ApiError ? e.message : shortReason(e) });
    } finally {
      setBusy(null);
    }
  }

  const blockedClear = entryProblem("CLEAR", entry);
  const blockedReject = entryProblem("REJECT", entry);
  return (
    <div className="grid gap-2 border-t border-black/5 pt-3 dark:border-white/10">
      <span className="opacity-70">Sign a decision (you are the checker; another approver submits it)</span>
      <div className="flex flex-wrap items-center gap-2">
        <button className={secondary} disabled={!api || busy !== null || blockedClear !== null} onClick={() => sign("CLEAR")}>
          {busy === "CLEAR" ? "Waiting for your wallet…" : "Sign: clear"}
        </button>
        <input
          className="rounded-md border border-black/15 p-1 font-mono text-xs dark:border-white/20"
          placeholder="REASON_CODE"
          aria-label={`Reject reason for payment ${entry.id}`}
          value={reason}
          onChange={(e) => setReason(e.target.value.toUpperCase())}
        />
        <button className={secondary} disabled={!api || busy !== null || blockedReject !== null || !reject.ok} onClick={() => sign("REJECT")}>
          {busy === "REJECT" ? "Waiting for your wallet…" : "Sign: reject"}
        </button>
      </div>
      {reason !== "" && !reject.ok && <p className="text-red-600">{reject.error}</p>}
      {message && <p className={message.ok ? "text-green-700 dark:text-green-400" : "text-red-600"}>{message.text}</p>}
    </div>
  );
}

/** The maker's part: a shared decision, checked in this browser (signature included), then submitted to the Escrow. */
function SharedDecision({
  stored,
  entry,
  issuer,
  account,
  roles,
  now,
  onSubmitted,
}: {
  stored: StoredDecision;
  entry: Entry;
  issuer: Address | undefined;
  account: Address | undefined;
  roles: Roles | undefined;
  now: bigint;
  onSubmitted: () => void;
}) {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pkg = stored.package;
  const { decision, signature } = pkg.signed;
  const signatureCheck = useQuery({ queryKey: ["decision-signature", stored.digest], queryFn: () => signedByChecker(pkg), staleTime: Infinity });

  const problems =
    account && roles
      ? makerProblems(pkg, { escrow: ESCROW.address, chainId: HUB_CHAIN_ID, entry, issuer, maker: account, makerRoles: roles, now })
      : [];
  if (signatureCheck.data === false) problems.unshift("The signature is not the checker's: don't submit it.");
  const mine = account !== undefined && decision.checker.toLowerCase() === account.toLowerCase();

  async function submit() {
    if (!client) return;
    setBusy(true);
    setError(null);
    try {
      const onChainDecision = { ...decision, action: DECISION_ACTIONS.indexOf(decision.action) };
      const functionName = decision.action === "CLEAR" ? "clear" : "reject";
      const hash = await writeContract.mutateAsync({ ...ESCROW, functionName, args: [onChainDecision, signature] });
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`${functionName} failed on-chain (tx ${hash})`);
      onSubmitted();
    } catch (e) {
      setError(shortReason(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2 rounded-md bg-black/5 p-3 dark:bg-white/5" data-testid={`decision-${stored.digest}`}>
      <p className="font-medium">{decisionSummary(decision)}</p>
      <p className="text-xs opacity-70">
        Signed by {shortAddress(decision.checker)} · valid until {time(decision.deadline)}
        {signatureCheck.data === true && " · signature checked in this browser"}
      </p>
      {mine ? (
        <p className="opacity-70">You signed this decision: another approver must submit it.</p>
      ) : (
        <>
          {problems.length > 0 && (
            <ul className="list-disc pl-5 text-red-600">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
          {account && (decision.action === "CLEAR" || decision.action === "REJECT") && (
            <button className={button} disabled={busy || problems.length > 0 || signatureCheck.data !== true} onClick={submit}>
              {busy ? "Waiting for your wallet…" : `I checked it: submit ${decision.action.toLowerCase()}`}
            </button>
          )}
        </>
      )}
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
}

/** CLEARED payments go to the Safe with one `settle` call (anyone may send it: the money can only go to the Safe). */
function SettleCard({ entries, onSettled }: { entries: Entry[]; onSettled: () => void }) {
  const { address } = useConnection();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ids = settleableIds(entries);
  const cleared = entries.filter((entry) => ids.includes(entry.id));

  async function settle() {
    if (!client) return;
    setBusy(true);
    setError(null);
    try {
      const hash = await writeContract.mutateAsync({ ...ESCROW, functionName: "settle", args: [ids] });
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`settle failed on-chain (tx ${hash})`);
      onSettled();
    } catch (e) {
      setError(shortReason(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Cleared, ready to move to the Safe">
      <div className="grid gap-3 text-sm">
        {cleared.length === 0 ? (
          <p className="opacity-70">No cleared payments waiting.</p>
        ) : (
          <ul className="grid gap-1">
            {cleared.map((entry) => (
              <li key={entry.id.toString()} data-testid={`cleared-${entry.id}`}>
                Payment #{entry.id.toString()}: {money(entry.amount, entry.token)} from {shortAddress(entry.payer)}
              </li>
            ))}
          </ul>
        )}
        {cleared.length > 0 && (
          <button className={button} disabled={!address || busy} onClick={settle}>
            {busy ? "Waiting for your wallet…" : `Move ${cleared.length} payment${cleared.length === 1 ? "" : "s"} to the Safe`}
          </button>
        )}
        {error && <p className="text-red-600">{error}</p>}
      </div>
    </Card>
  );
}

/**
 * REJECTED payments. Paid on this chain: the payer claims them on the pay app (W10). Paid from Base: anyone sends them
 * back from here over CCIP (W11b); the money can only go to the recorded payer.
 */
function RejectedCard({ entries, onRefunded }: { entries: Entry[]; onRefunded: () => void }) {
  const [sent, setSent] = useState<{ entryId: bigint; messageId: Hex | undefined } | null>(null);
  const rejected = entries.filter((entry) => stateName(entry) === "REJECTED").sort((a, b) => (a.id < b.id ? -1 : 1));
  return (
    <Card title="Rejected, waiting to go back to the payer">
      <div className="grid gap-2 text-sm">
        {rejected.length === 0 ? (
          <p className="opacity-70">No rejected payments waiting.</p>
        ) : (
          <ul className="grid gap-2">
            {rejected.map((entry) => (
              <li key={entry.id.toString()} data-testid={`rejected-${entry.id}`}>
                Payment #{entry.id.toString()}: {money(entry.amount, entry.token)} to {shortAddress(entry.payer)} ({reasonText(entry.reason) || "no reason"})
                {entry.sourceChain !== HUB_SELECTOR && ` on ${chainName(entry.sourceChain)}`}
                {entry.frozen && " · frozen"}
                {refundableToSpoke(entry) && (
                  <RefundToBase
                    entry={entry}
                    onSent={(messageId) => {
                      setSent({ entryId: entry.id, messageId });
                      onRefunded();
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {sent && (
          <p className="text-green-700 dark:text-green-400" data-testid="refund-sent">
            Payment #{sent.entryId.toString()} is on its way back to its payer.{" "}
            {sent.messageId && ccipMessage(sent.messageId) && (
              <a className="underline" href={ccipMessage(sent.messageId)} target="_blank" rel="noreferrer">
                Follow it
              </a>
            )}
          </p>
        )}
        <p className="opacity-70">
          Money paid on Sepolia: the payer takes it back on the pay app&apos;s Refunds page. Money paid from Base: send it back from here.
        </p>
      </div>
    </Card>
  );
}

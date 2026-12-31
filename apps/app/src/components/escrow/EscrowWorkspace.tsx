"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { zeroAddress, zeroHash, type Address, type Hex } from "viem";
import { useConnection, usePublicClient, useSignTypedData, useWriteContract } from "wagmi";
import { Quiet } from "@/components/Card";
import { Cat } from "@tpl/ui/atoms/Cat";
import { Paws } from "@tpl/ui/molecules/Paws";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { etherscanLink, SENT, useToast } from "@tpl/ui/molecules/Toasts";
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

/** Why the Escrow held a payment (`EscrowReasons.sol`), in plain words. Its code is shown next to the amount. */
const HELD_BECAUSE: Record<string, string> = {
  INVOICE_CANCELLED: "Paid after the invoice was cancelled",
  INVOICE_EXPIRED: "Paid after the due date",
  INVOICE_UNKNOWN: "Paid for an unknown invoice",
  OVERPAID: "More than the invoice asked for",
  PAYER_NOT_ALLOWED: "Paid from a wallet that isn't allowed",
  SANCTIONED: "The payer is on the sanctions list",
  SANCTIONS_CHECK_FAILED: "The sanctions check didn't answer",
  VERDICT_TIMEOUT: "The compliance check took too long",
  WRONG_TOKEN: "Paid in the wrong token",
};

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
                  {money(entry.amount, entry.token)}
                  <span className="text-xs font-normal text-muted-foreground">
                    Payment #{entry.id.toString()}
                    {entry.invoiceId !== 0n && `, invoice #${entry.invoiceId}`}
                  </span>
                </button>
              ))}
            </div>
          )}
          {!api && <p className="text-sm text-warning">No signature service is configured: decisions can&apos;t be shared.</p>}
          {decisionsError && <p className="text-sm text-destructive">Couldn&apos;t load shared decisions: {shortReason(decisionsError)}</p>}
        </Quiet>
        {chosen && now !== undefined ? (
          <PaymentCard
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
            <section className="panel with-cat relative min-h-56 content-center p-10">
              <Cat />
              <h2 className="text-2xl font-semibold">Nothing needs a decision</h2>
              <p className="text-sm text-muted-foreground">Payments that don&apos;t fit their invoice wait here for two approvers.</p>
            </section>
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
  const token = tokenByAddress(entry.token);
  const why = reasonText(entry.reason);
  const decided = decisions.length > 0 ? 1 : 0;
  return (
    <article className="split with-cat" data-testid={`payment-${entry.id}`}>
      <Cat awake />
      <div className="half text-sm">
        <h2 className="text-base text-muted-foreground">
          Payment #{entry.id.toString()}
          {entry.invoiceId !== 0n && ` for invoice #${entry.invoiceId}`}
        </h2>
        <p className="flex flex-wrap items-baseline gap-x-4">
          <strong className="amount">{token ? formatToken(entry.amount, token.decimals) : entry.amount.toString()}</strong>
          <span className="text-2xl font-medium text-muted-foreground">{token?.symbol ?? shortAddress(entry.token)}</span>
        </p>
        <p className="grid gap-1.5 leading-relaxed">
          <span className="text-muted-foreground">From, on {chainName(entry.sourceChain)}</span>
          <span className="text-[0.8125rem] break-all">{entry.payer === zeroAddress ? "unknown" : <AddressLink address={entry.payer} chain={entry.sourceChain} full />}</span>
        </p>
        {issuer && (
          <p className="text-muted-foreground">
            {issuer === zeroAddress ? (
              "Unknown invoice: there is no such number."
            ) : (
              <>
                The invoice was issued by <AddressLink address={issuer} />.
              </>
            )}
          </p>
        )}
        <span className="tag tag-warn">
          {stateName(entry)}
          {why && `: ${why}`}
        </span>
      </div>
      <div className="half text-sm">
        <div className="grid gap-4 lg:pt-6">
          <p className="text-2xl leading-snug font-semibold">{HELD_BECAUSE[why] ?? "A person has to look at this"}</p>
          <p className="leading-relaxed text-muted-foreground">Two approvers decide: one signs, another submits.</p>
          <Paws signed={decided} needed={2} />
        </div>
        {entry.frozen && <p className="text-destructive">Frozen: nothing may move this payment until the treasury unfreezes it.</p>}
        {decisions.map((stored) => (
          <SharedDecision
            key={stored.digest}
            stored={stored}
            entry={entry}
            issuer={issuer}
            account={account}
            roles={roles}
            now={now}
            onSubmitted={onChanged}
          />
        ))}
        {!entry.frozen && <SignDecision entry={entry} issuer={issuer} account={account} roles={roles} now={now} onShared={onChanged} />}
      </div>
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
  const startToast = useToast();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<DecisionAction | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  if (!account || !roles) return null;
  if (!roles.approver) return <p className="text-muted-foreground">Waiting for two approvers.</p>; // other roles only watch (W12)
  const problems = deciderProblems(account, roles, issuer);
  if (problems.length > 0) return <p className="text-muted-foreground">{problems.join(" ")}</p>;
  const reject = reasonCode(reason);

  async function sign(action: DecisionAction) {
    if (!api || !account) return;
    const detail = action === "REJECT" ? (reject.ok ? reject.detail : null) : zeroHash;
    if (!detail) return;
    setBusy(action);
    setMessage(null);
    const progress = startToast();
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
      setReason("");
      progress.done("Your decision is signed.");
      onShared();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof ApiError ? e.message : shortReason(e) });
      progress.fail("The decision was not signed.");
    } finally {
      setBusy(null);
    }
  }

  const blockedClear = entryProblem("CLEAR", entry);
  const blockedReject = entryProblem("REJECT", entry);
  return (
    <div className="mt-auto grid gap-4">
      <button
        className="btn btn-main w-full"
        aria-busy={busy === "CLEAR"}
        disabled={!api || busy !== null || blockedClear !== null}
        onClick={() => sign("CLEAR")}
      >
        {busy === "CLEAR" ? "Waiting for your wallet…" : "Sign: clear"}
      </button>
      <label className="grid gap-2">
        <span className="text-muted-foreground">Or send it back, with a reason</span>
        <input
          className="field"
          placeholder="WRONG_PAYER"
          disabled={busy !== null}
          aria-label={`Reject reason for payment ${entry.id}`}
          value={reason}
          onChange={(e) => setReason(e.target.value.toUpperCase())}
        />
      </label>
      {reason !== "" && !reject.ok && <p className="text-destructive">{reject.error}</p>}
      <button
        className="btn-quiet w-full"
        aria-busy={busy === "REJECT"}
        disabled={!api || busy !== null || blockedReject !== null || !reject.ok}
        onClick={() => sign("REJECT")}
      >
        {busy === "REJECT" ? "Waiting for your wallet…" : "Sign: reject"}
      </button>
      {message && <p className={message.ok ? "result-ok" : "text-destructive"}>{message.text}</p>}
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
  const startToast = useToast();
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
    const progress = startToast();
    try {
      const onChainDecision = { ...decision, action: DECISION_ACTIONS.indexOf(decision.action) };
      const functionName = decision.action === "CLEAR" ? "clear" : "reject";
      const hash = await writeContract.mutateAsync({ ...ESCROW, functionName, args: [onChainDecision, signature] });
      progress.update(SENT);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`${functionName} failed on-chain (tx ${hash})`);
      progress.done(
        `Payment #${entry.id} is ${decision.action === "CLEAR" ? "cleared: it can move to the Safe" : "rejected: it goes back to its payer"}.`,
        etherscanLink(hash),
      );
      onSubmitted();
    } catch (e) {
      setError(shortReason(e));
      progress.fail("Nothing was moved or changed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2 rounded-lg bg-background/50 p-4" data-testid={`decision-${stored.digest}`}>
      <p className="font-medium">{decisionSummary(decision)}</p>
      <p className="text-xs text-muted-foreground">
        Signed by <AddressLink address={decision.checker} /> · valid until {time(decision.deadline)}
        {signatureCheck.data === true && " · signature checked in this browser"}
      </p>
      {!roles?.approver ? null : mine ? (
        <p className="text-muted-foreground">You signed this decision: another approver must submit it.</p>
      ) : (
        <>
          {problems.length > 0 && (
            <ul className="list-disc pl-5 text-destructive">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
          {account && (decision.action === "CLEAR" || decision.action === "REJECT") && (
            <button className="btn" aria-busy={busy} disabled={busy || problems.length > 0 || signatureCheck.data !== true} onClick={submit}>
              {busy ? "Waiting for your wallet…" : `I checked it: submit ${decision.action.toLowerCase()}`}
            </button>
          )}
        </>
      )}
      {error && <p className="text-destructive">{error}</p>}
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
  const startToast = useToast();
  const ids = settleableIds(entries);
  const cleared = entries.filter((entry) => ids.includes(entry.id));

  async function settle() {
    if (!client) return;
    setBusy(true);
    setError(null);
    const progress = startToast();
    try {
      const hash = await writeContract.mutateAsync({ ...ESCROW, functionName: "settle", args: [ids] });
      progress.update(SENT);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`settle failed on-chain (tx ${hash})`);
      progress.done(ids.length === 1 ? "The payment is in the Safe." : `${ids.length} payments are in the Safe.`, etherscanLink(hash));
      onSettled();
    } catch (e) {
      setError(shortReason(e));
      progress.fail("Nothing was moved or changed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Quiet title="Cleared">
      <div className="grid gap-3 text-sm">
        {cleared.length === 0 ? (
          <p className="text-muted-foreground">No cleared payments waiting.</p>
        ) : (
          <ul className="grid gap-1">
            {cleared.map((entry) => (
              <li key={entry.id.toString()} data-testid={`cleared-${entry.id}`}>
                Payment #{entry.id.toString()}: {money(entry.amount, entry.token)} from <AddressLink address={entry.payer} chain={entry.sourceChain} />
              </li>
            ))}
          </ul>
        )}
        {cleared.length > 0 && (
          <button className="btn" aria-busy={busy} disabled={!address || busy} onClick={settle}>
            {busy ? "Waiting for your wallet…" : `Move ${cleared.length} payment${cleared.length === 1 ? "" : "s"} to the Safe`}
          </button>
        )}
        {error && <p className="text-destructive">{error}</p>}
      </div>
    </Quiet>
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
    <Quiet title="Going back to the payer">
      <div className="grid gap-2 text-sm">
        {rejected.length === 0 ? (
          <p className="text-muted-foreground">No rejected payments waiting.</p>
        ) : (
          <ul className="grid gap-2">
            {rejected.map((entry) => (
              <li key={entry.id.toString()} data-testid={`rejected-${entry.id}`}>
                Payment #{entry.id.toString()}: {money(entry.amount, entry.token)} to <AddressLink address={entry.payer} chain={entry.sourceChain} /> (
                {reasonText(entry.reason) || "no reason"}){entry.sourceChain !== HUB_SELECTOR && ` on ${chainName(entry.sourceChain)}`}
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
          <p className="result-ok" data-testid="refund-sent">
            Payment #{sent.entryId.toString()} is on its way back to its payer.{" "}
            {sent.messageId && ccipMessage(sent.messageId) && (
              <a className="link" href={ccipMessage(sent.messageId)} target="_blank" rel="noreferrer">
                Follow it
              </a>
            )}
          </p>
        )}
        <p className="text-muted-foreground">
          Money paid on Sepolia: the payer takes it back on the pay app&apos;s Refunds page. Money paid from Base: send it back from here.
        </p>
      </div>
    </Quiet>
  );
}

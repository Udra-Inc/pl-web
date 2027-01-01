"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatUnits } from "viem";
import { useConnection, usePublicClient, useReadContract, useSignTypedData, useWriteContract } from "wagmi";
import { BudgetStrip } from "@/components/BudgetStrip";
import { Loading } from "@/components/Card";
import { Cat } from "@tpl/ui/atoms/Cat";
import { etherscanLink, SENT, useToast } from "@tpl/ui/molecules/Toasts";
import { CopyBox } from "@/components/payments/CopyBox";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { PaymentRules } from "@/components/payments/PaymentRules";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { usePayees } from "@/hooks/usePayees";
import { ADAPTER, usePayoutChecks } from "@/hooks/usePayoutChecks";
import { useVerdict } from "@/hooks/useVerdict";
import { parseAmount } from "@tpl/shared/amount";
import { api, OPEN_PROPOSALS_KEY, shareProposal } from "@/lib/api";
import { withGasMargin } from "@/lib/gas";
import { LANE_TOKENS, maxFeeFor, payoutsIn } from "@/lib/payouts";
import { HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { roleId, shortAddress } from "@tpl/shared/format";
import { isActive } from "@/lib/payees";
import { chainName, HUB_SELECTOR, SPOKE_SELECTOR } from "@tpl/shared/policy";
import {
  intentHash,
  payoutCalls,
  PROPOSAL_LIFETIME_SECONDS,
  proposalPackage,
  proposalTypedData,
  randomNonce,
  toJson,
  transferCall,
  type Call,
  type Proposal,
  type ProposalPackage,
} from "@/lib/proposal";
import { TOKENS } from "@tpl/shared/tokens";
import { shortReason } from "@/lib/logScan";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];
const SAFE = treasurySafeAddress[HUB_CHAIN_ID];
const OPERATOR = roleId("OPERATOR");
const DENY = 2;
const DEFAULT_TOKEN = "USDC";

type Sharing = { state: "sharing" } | { state: "shared" } | { state: "failed"; error: string };

/**
 * Step 1: an OPERATOR member picks a payee, token and amount, signs the EIP-712 Proposal and submits it (W3). Once it
 * is on-chain, the package goes to the signature service so approvers find it in their list (B1b); the copy box stays
 * as the way around a service that is down.
 * A payee on Base Sepolia is paid through our CCIP adapter (W11c): two calls and a fee from the Safe's ETH.
 */
export function ProposeForm() {
  const { address } = useConnection();
  const { payees, block } = usePayees();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const signTypedData = useSignTypedData();
  const writeContract = useWriteContract();
  const queryClient = useQueryClient();

  const startToast = useToast();

  const [payeeKey, setPayeeKey] = useState("");
  const [symbol, setSymbol] = useState(DEFAULT_TOKEN);
  const [amountText, setAmountText] = useState("");
  const [proposed, setProposed] = useState<ProposalPackage | null>(null); // the last one: its result stays under the emptied form
  const [sharing, setSharing] = useState<Sharing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const now = block.data?.timestamp;
  const active = (payees.data ?? []).filter((p) => now !== undefined && isActive(p, now));
  // The same address can be a payee on both chains, so the choice is chain + address
  const keyOf = (p: { chainSelector: bigint; payee: string }) => `${p.chainSelector}:${p.payee}`;
  const chosen = active.find((p) => keyOf(p) === payeeKey);
  const payee = chosen?.payee;
  const toBase = chosen?.chainSelector === SPOKE_SELECTOR;
  const tokens = toBase ? LANE_TOKENS : TOKENS;
  const token = tokens.find((t) => t.symbol === symbol) ?? tokens[0]!;
  const amount = parseAmount(amountText, token.decimals);
  const amountValue = amount.ok ? amount.value : undefined;

  const quote = useReadContract({
    ...ADAPTER,
    chainId: HUB_CHAIN_ID,
    functionName: "quotePayout",
    args: payee && amountValue !== undefined ? [SPOKE_SELECTOR, payee, token.address, amountValue] : undefined,
    query: { enabled: toBase && payee !== undefined && amountValue !== undefined, refetchInterval: REFRESH_MS },
  });
  const maxFee = quote.data === undefined ? undefined : maxFeeFor(quote.data);
  const calls = buildCalls();
  const verdict = useVerdict(calls, OPERATOR, address);
  const checks = usePayoutChecks(payoutsIn(calls));
  const payoutReady = !toBase || checks.data?.problems.length === 0;

  function buildCalls(): Call[] | undefined {
    if (!payee || amountValue === undefined) return undefined;
    if (!toBase) return [transferCall(token.address, payee, amountValue)];
    if (maxFee === undefined) return undefined; // the fee is part of the calls
    return payoutCalls(ADAPTER.address, { chainSelector: SPOKE_SELECTOR, payee, token: token.address, amount: amountValue, maxFee });
  }

  function clear() {
    setPayeeKey("");
    setAmountText("");
    setSymbol(DEFAULT_TOKEN);
    setError(null);
  }

  async function share(pkg: ProposalPackage) {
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

  async function propose() {
    if (!calls || !address || now === undefined || !client) return;
    setBusy(true);
    setError(null);
    setProposed(null);
    setSharing(null);
    const progress = startToast("Confirm twice in your wallet: sign the payment, then submit it.");
    try {
      const proposal: Proposal = {
        intentHash: intentHash(SAFE, HUB_CHAIN_ID, calls),
        role: OPERATOR,
        proposer: address,
        nonce: randomNonce(),
        deadline: now + PROPOSAL_LIFETIME_SECONDS,
      };
      const signature = await signTypedData.mutateAsync(proposalTypedData(MODULE, HUB_CHAIN_ID, proposal));
      const call = { address: MODULE, abi: paymentModuleAbi, functionName: "propose", args: [calls, proposal, signature] } as const;
      const gas = withGasMargin(await client.estimateContractGas({ ...call, account: address }));
      const hash = await writeContract.mutateAsync({ ...call, chainId: HUB_CHAIN_ID, gas });
      progress.update(SENT);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`propose reverted (tx ${hash})`);
      const pkg = proposalPackage(MODULE, HUB_CHAIN_ID, calls, proposal);
      setProposed(pkg);
      progress.done("Your payment is proposed.", etherscanLink(hash));
      clear(); // ready for the next payment, and the same one can't be sent twice by a second click
      void share(pkg);
    } catch (e) {
      setError(shortReason(e));
      progress.fail("The payment was not proposed.");
    } finally {
      setBusy(false);
    }
  }

  const denied = verdict.data?.decision === DENY;
  return (
    <>
      <section className="split with-cat">
        <Cat awake={denied} />
        <div className="half text-sm">
          <h2 className="text-base text-muted-foreground">New payment</h2>
          {payees.isPending ? (
            <Loading label="Reading the approved payees…" />
          ) : payees.error ? (
            <p className="text-destructive">Could not read the contracts: {shortReason(payees.error)}</p>
          ) : (
            <fieldset disabled={busy} className="contents">
              <div className="amount-row">
                <input
                  className="field-amount"
                  aria-label="Amount"
                  inputMode="decimal"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  placeholder="0"
                />
                <select className="field-unit" aria-label="Token" value={token.symbol} onChange={(e) => setSymbol(e.target.value)}>
                  {tokens.map((t) => (
                    <option key={t.symbol} value={t.symbol}>
                      {t.symbol}
                    </option>
                  ))}
                </select>
              </div>
              {amountText !== "" && !amount.ok && <p className="text-destructive">{amount.error}</p>}
              <label className="grid grid-cols-1 gap-2">
                <span className="text-muted-foreground">Pay to</span>
                <select className="field" value={payeeKey} onChange={(e) => setPayeeKey(e.target.value)}>
                  <option value="">Choose an approved payee</option>
                  {[HUB_SELECTOR, SPOKE_SELECTOR].map((selector) => (
                    <optgroup key={selector.toString()} label={`On ${chainName(selector)}`}>
                      {active
                        .filter((p) => p.chainSelector === selector)
                        .map((p) => (
                          <option key={keyOf(p)} value={keyOf(p)}>
                            {shortAddress(p.payee)} ({p.payee})
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              {toBase && quote.data !== undefined && maxFee !== undefined && (
                <p data-testid="payout-fee" className="leading-relaxed text-muted-foreground">
                  Goes to Base Sepolia over CCIP. The fee is {formatUnits(quote.data, 18)} ETH now, paid by the Safe. The proposal allows up to{" "}
                  {formatUnits(maxFee, 18)} ETH in case it rises; what isn&apos;t used returns to the Safe.
                </p>
              )}
              {toBase && <PayoutNotes problems={checks.data?.problems} warnings={checks.data?.warnings} error={quote.error ?? checks.error} />}
              {verdict.error && <p className="text-destructive">Could not ask the engine: {shortReason(verdict.error)}</p>}
              <div className="mt-auto flex flex-wrap gap-3">
                <button
                  className="btn btn-main"
                  aria-busy={busy}
                  disabled={!calls || busy || !verdict.data || denied || !payoutReady}
                  onClick={propose}
                >
                  {busy ? "Waiting for your wallet…" : "Sign and submit proposal"}
                </button>
                <button className="btn-quiet px-5" disabled={busy || (payeeKey === "" && amountText === "" && !error)} onClick={clear}>
                  Clear
                </button>
              </div>
            </fieldset>
          )}
          {error && <p className="text-destructive">{error}</p>}
          {proposed && sharing?.state === "sharing" && <p>Proposed on-chain. Sharing it with the approvers…</p>}
          {proposed && sharing?.state === "shared" && (
            <div className="result-ok">
              <p>Proposed and shared: approvers see it under Open proposals.</p>
              <PaymentSummary calls={proposed.calls} />
            </div>
          )}
          {proposed && sharing?.state === "failed" && (
            <div className="grid gap-2">
              <p className="text-destructive">Proposed on-chain, but not shared: {sharing.error}</p>
              <button className="btn-quiet" onClick={() => share(proposed)}>
                Try sharing again
              </button>
            </div>
          )}
          {proposed &&
            (api ? (
              <details>
                <summary className="w-fit text-muted-foreground hover:text-foreground">Or copy the package by hand</summary>
                <CopyBox label="Proposal package" text={toJson(proposed)} />
              </details>
            ) : (
              <CopyBox label="Proposal package: send it to the approvers" text={toJson(proposed)} />
            ))}
        </div>
        <div className="half">
          <PaymentRules calls={calls} role={OPERATOR} verdict={calls && verdict.data} empty="Enter a payment to check it" />
        </div>
      </section>
      <BudgetStrip spend={calls && verdict.data && !denied ? verdict.data.usdValue : 0n} />
    </>
  );
}

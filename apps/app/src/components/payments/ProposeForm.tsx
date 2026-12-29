"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatUnits } from "viem";
import { useConnection, usePublicClient, useReadContract, useSignTypedData, useWriteContract } from "wagmi";
import { Card } from "@/components/Card";
import { CopyBox } from "@/components/payments/CopyBox";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { VerdictLine } from "@/components/payments/VerdictLine";
import { paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { useMyRoles } from "@/hooks/useMyRoles";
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

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];
const SAFE = treasurySafeAddress[HUB_CHAIN_ID];
const OPERATOR = roleId("OPERATOR");
const DENY = 2;

type Sharing = { state: "sharing" } | { state: "shared" } | { state: "failed"; error: string };

/**
 * Step 1: an OPERATOR member picks a payee, token and amount, signs the EIP-712 Proposal and submits it (W3). Once it
 * is on-chain, the package goes to the signature service so approvers find it in their list (B1b); the copy box stays
 * as the way around a service that is down.
 * A payee on Base Sepolia is paid through our CCIP adapter (W11c): two calls and a fee from the Safe's ETH.
 */
export function ProposeForm() {
  const { address } = useConnection();
  const { roles } = useMyRoles(address);
  const { payees, block } = usePayees();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const signTypedData = useSignTypedData();
  const writeContract = useWriteContract();
  const queryClient = useQueryClient();

  const [payeeKey, setPayeeKey] = useState("");
  const [symbol, setSymbol] = useState(TOKENS[0]!.symbol);
  const [amountText, setAmountText] = useState("");
  const [proposed, setProposed] = useState<ProposalPackage | null>(null);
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
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`propose reverted (tx ${hash})`);
      const pkg = proposalPackage(MODULE, HUB_CHAIN_ID, calls, proposal);
      setProposed(pkg);
      void share(pkg);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!address) return <Card title="1 · Propose a payment">Connect an OPERATOR wallet to propose.</Card>;
  if (roles && !roles.operator) {
    return <Card title="1 · Propose a payment">This wallet is not an OPERATOR member, so it can&apos;t propose.</Card>;
  }

  return (
    <Card title="1 · Propose a payment" note="OPERATOR" isPending={payees.isPending} error={payees.error}>
      <div className="grid grid-cols-1 gap-3 text-sm">
        <label className="grid grid-cols-1 gap-1">
          <span className="opacity-70">Payee (active)</span>
          <select className="rounded-md border border-black/15 p-2 dark:border-white/20" value={payeeKey} onChange={(e) => setPayeeKey(e.target.value)}>
            <option value="">Choose…</option>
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
        <div className="flex gap-3">
          <label className="grid min-w-0 flex-1 grid-cols-1 gap-1">
            <span className="opacity-70">Amount</span>
            <input className="rounded-md border border-black/15 p-2 dark:border-white/20" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} placeholder="250.00" />
          </label>
          <label className="grid gap-1">
            <span className="opacity-70">Token</span>
            <select className="rounded-md border border-black/15 p-2 dark:border-white/20" value={token.symbol} onChange={(e) => setSymbol(e.target.value)}>
              {tokens.map((t) => (
                <option key={t.symbol} value={t.symbol}>
                  {t.symbol}
                </option>
              ))}
            </select>
          </label>
        </div>
        {amountText !== "" && !amount.ok && <p className="text-red-600">{amount.error}</p>}
        {toBase && quote.data !== undefined && maxFee !== undefined && (
          <p data-testid="payout-fee" className="opacity-80">
            Goes to Base Sepolia over CCIP. The fee is {formatUnits(quote.data, 18)} ETH now, paid by the Safe. The proposal allows up to{" "}
            {formatUnits(maxFee, 18)} ETH in case it rises; what isn&apos;t used returns to the Safe.
          </p>
        )}
        {toBase && <PayoutNotes problems={checks.data?.problems} warnings={checks.data?.warnings} error={quote.error ?? checks.error} />}
        {verdict.error && <p className="text-red-600">Could not ask the engine: {verdict.error.message}</p>}
        {verdict.data && <VerdictLine verdict={verdict.data} />}
        <button
          className="w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
          disabled={!calls || busy || !verdict.data || verdict.data.decision === DENY || !payoutReady}
          onClick={propose}
        >
          {busy ? "Waiting for your wallet…" : "Sign and submit proposal"}
        </button>
        {error && <p className="text-red-600">{error}</p>}
        {proposed && sharing?.state === "sharing" && <p>Proposed on-chain. Sharing it with the approvers…</p>}
        {proposed && sharing?.state === "shared" && (
          <p className="text-green-700 dark:text-green-400">Proposed and shared: approvers see it under Open proposals.</p>
        )}
        {proposed && sharing?.state === "failed" && (
          <div className="grid gap-1">
            <p className="text-red-600">Proposed on-chain, but not shared: {sharing.error}</p>
            <button className="w-fit rounded-md border border-black/15 px-3 py-1 dark:border-white/20" onClick={() => share(proposed)}>
              Try sharing again
            </button>
          </div>
        )}
        {proposed &&
          (api ? (
            <details>
              <summary className="cursor-pointer opacity-70">Or copy the package by hand</summary>
              <CopyBox label="Proposal package" text={toJson(proposed)} />
            </details>
          ) : (
            <CopyBox label="Proposal package: send it to the approvers" text={toJson(proposed)} />
          ))}
      </div>
    </Card>
  );
}

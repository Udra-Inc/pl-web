"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { Address } from "viem";
import { useConnection, usePublicClient, useSignTypedData, useWriteContract } from "wagmi";
import { Card } from "@/components/Card";
import { CopyBox } from "@/components/payments/CopyBox";
import { VerdictLine } from "@/components/payments/VerdictLine";
import { paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { useMyRoles } from "@/hooks/useMyRoles";
import { usePayees } from "@/hooks/usePayees";
import { useVerdict } from "@/hooks/useVerdict";
import { parseAmount } from "@tpl/shared/amount";
import { api, OPEN_PROPOSALS_KEY, shareProposal } from "@/lib/api";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { roleId, shortAddress } from "@tpl/shared/format";
import { isActive } from "@/lib/payees";
import { CHAIN_SELECTORS } from "@tpl/shared/policy";
import {
  intentHash,
  PROPOSAL_LIFETIME_SECONDS,
  proposalPackage,
  proposalTypedData,
  randomNonce,
  toJson,
  transferCall,
  type Proposal,
  type ProposalPackage,
} from "@/lib/proposal";
import { TOKENS } from "@tpl/shared/tokens";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];
const SAFE = treasurySafeAddress[HUB_CHAIN_ID];
const OPERATOR = roleId("OPERATOR");
const DENY = 2;
const HUB_SELECTOR = Object.keys(CHAIN_SELECTORS).find((s) => CHAIN_SELECTORS[s] === "Sepolia") ?? "";

type Sharing = { state: "sharing" } | { state: "shared" } | { state: "failed"; error: string };

/**
 * Step 1: an OPERATOR member picks a payee, token and amount, signs the EIP-712 Proposal and submits it (W3). Once it
 * is on-chain, the package goes to the signature service so approvers find it in their list (B1b); the copy box stays
 * as the way around a service that is down.
 */
export function ProposeForm() {
  const { address } = useConnection();
  const { roles } = useMyRoles(address);
  const { payees, block } = usePayees();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const signTypedData = useSignTypedData();
  const writeContract = useWriteContract();
  const queryClient = useQueryClient();

  const [payee, setPayee] = useState<Address | "">("");
  const [tokenIndex, setTokenIndex] = useState(0);
  const [amountText, setAmountText] = useState("");
  const [proposed, setProposed] = useState<ProposalPackage | null>(null);
  const [sharing, setSharing] = useState<Sharing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const token = TOKENS[tokenIndex];
  const amount = parseAmount(amountText, token.decimals);
  const now = block.data?.timestamp;
  const hubPayees = (payees.data ?? []).filter(
    (p) => p.chainSelector.toString() === HUB_SELECTOR && now !== undefined && isActive(p, now),
  );
  const amountValue = amount.ok ? amount.value : undefined;
  const calls = useMemo(
    () => (payee && amountValue !== undefined ? [transferCall(token.address, payee, amountValue)] : undefined),
    [payee, amountValue, token.address],
  );
  const verdict = useVerdict(calls, OPERATOR, address);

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
      const hash = await writeContract.mutateAsync({
        address: MODULE,
        abi: paymentModuleAbi,
        chainId: HUB_CHAIN_ID,
        functionName: "propose",
        args: [calls, proposal, signature],
      });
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
      <div className="grid gap-3 text-sm">
        <label className="grid gap-1">
          <span className="opacity-70">Payee (active, on Sepolia)</span>
          <select className="rounded-md border border-black/15 p-2 dark:border-white/20" value={payee} onChange={(e) => setPayee(e.target.value as Address)}>
            <option value="">Choose…</option>
            {hubPayees.map((p) => (
              <option key={p.payee} value={p.payee}>
                {shortAddress(p.payee)} ({p.payee})
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-3">
          <label className="grid flex-1 gap-1">
            <span className="opacity-70">Amount</span>
            <input className="rounded-md border border-black/15 p-2 dark:border-white/20" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} placeholder="250.00" />
          </label>
          <label className="grid gap-1">
            <span className="opacity-70">Token</span>
            <select className="rounded-md border border-black/15 p-2 dark:border-white/20" value={tokenIndex} onChange={(e) => setTokenIndex(Number(e.target.value))}>
              {TOKENS.map((t, i) => (
                <option key={t.symbol} value={i}>
                  {t.symbol}
                </option>
              ))}
            </select>
          </label>
        </div>
        {amountText !== "" && !amount.ok && <p className="text-red-600">{amount.error}</p>}
        {verdict.error && <p className="text-red-600">Could not ask the engine: {verdict.error.message}</p>}
        {verdict.data && <VerdictLine verdict={verdict.data} />}
        <button
          className="w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
          disabled={!calls || busy || !verdict.data || verdict.data.decision === DENY}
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

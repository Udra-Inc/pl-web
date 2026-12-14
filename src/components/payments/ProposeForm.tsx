"use client";

import { useMemo, useState } from "react";
import type { Address } from "viem";
import { useConnection, usePublicClient, useSignTypedData, useWriteContract } from "wagmi";
import { Card } from "@/components/Card";
import { CopyBox } from "@/components/payments/CopyBox";
import { VerdictLine } from "@/components/payments/VerdictLine";
import { paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@/contracts/generated";
import { useMyRoles } from "@/hooks/useMyRoles";
import { usePayees } from "@/hooks/usePayees";
import { useVerdict } from "@/hooks/useVerdict";
import { parseAmount } from "@/lib/amount";
import { HUB_CHAIN_ID } from "@/lib/contracts";
import { roleId, shortAddress } from "@/lib/format";
import { isActive } from "@/lib/payees";
import { CHAIN_SELECTORS } from "@/lib/policy";
import {
  intentHash,
  PROPOSAL_LIFETIME_SECONDS,
  proposalPackage,
  proposalTypedData,
  randomNonce,
  toJson,
  transferCall,
  type Proposal,
} from "@/lib/proposal";
import { TOKENS } from "@/lib/tokens";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];
const SAFE = treasurySafeAddress[HUB_CHAIN_ID];
const OPERATOR = roleId("OPERATOR");
const DENY = 2;
const HUB_SELECTOR = Object.keys(CHAIN_SELECTORS).find((s) => CHAIN_SELECTORS[s] === "Sepolia") ?? "";

/** Step 1: an OPERATOR member picks a payee, token and amount, signs the EIP-712 Proposal and submits it (W3). */
export function ProposeForm() {
  const { address } = useConnection();
  const { roles } = useMyRoles(address);
  const { payees, block } = usePayees();
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const signTypedData = useSignTypedData();
  const writeContract = useWriteContract();

  const [payee, setPayee] = useState<Address | "">("");
  const [tokenIndex, setTokenIndex] = useState(0);
  const [amountText, setAmountText] = useState("");
  const [packageJson, setPackageJson] = useState<string | null>(null);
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

  async function propose() {
    if (!calls || !address || now === undefined || !client) return;
    setBusy(true);
    setError(null);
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
      setPackageJson(toJson(proposalPackage(MODULE, HUB_CHAIN_ID, calls, proposal)));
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
        {packageJson && (
          <CopyBox label="Proposal package: send it to the approvers" text={packageJson} />
        )}
      </div>
    </Card>
  );
}

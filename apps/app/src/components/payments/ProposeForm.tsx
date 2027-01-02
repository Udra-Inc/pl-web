"use client";

import { useState } from "react";
import { formatUnits } from "viem";
import { useConnection, usePublicClient, useSignTypedData, useWriteContract } from "wagmi";

import { useNewPayment } from "@/hooks/useNewPayment";
import { usePayees } from "@/hooks/usePayees";
import { useShareProposal } from "@/hooks/useShareProposal";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import { withGasMargin } from "@/lib/gas";
import { isActive } from "@/lib/payees";
import { intentHash, type Proposal, PROPOSAL_LIFETIME_SECONDS, proposalPackage, proposalTypedData, randomNonce } from "@/lib/proposal";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortReason } from "@tpl/shared/errors";
import { roleId } from "@tpl/shared/format";
import { paymentModuleAbi, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";

import { BudgetStrip } from "@/components/payments/BudgetStrip";
import { PayeeSelect } from "@/components/payments/PayeeSelect";
import { PaymentRules } from "@/components/payments/PaymentRules";
import { PayoutNotes } from "@/components/payments/PayoutNotes";
import { ProposalShared } from "@/components/payments/ProposalShared";
import { Button, ErrorText, Loading } from "@tpl/ui/atoms";
import { AmountField } from "@tpl/ui/molecules/AmountField";
import { Half, SplitPanel } from "@tpl/ui/molecules/SplitPanel";
import { etherscanLink } from "@tpl/ui/molecules/Toasts";

const MODULE = paymentModuleAddress[HUB_CHAIN_ID];
const SAFE = treasurySafeAddress[HUB_CHAIN_ID];
const OPERATOR = roleId("OPERATOR");
const DENY = 2;
const DEFAULT_TOKEN = "USDC";

/**
 * Step 1: an OPERATOR member picks a payee, token and amount, signs the EIP-712 Proposal and submits it (W3). Once it
 * is on-chain, the package goes to the signature service so approvers find it in their list (B1b); the copy box stays
 * as the way around a service that is down.
 * A payee on Base Sepolia is paid through our CCIP adapter (W11c): two calls and a fee from the Safe's ETH.
 */
export function ProposeForm() {
  const { address } = useConnection();
  const { payees, block } = usePayees();
  const now = block.data?.timestamp;
  const active = (payees.data ?? []).filter((p) => now !== undefined && isActive(p, now));
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const signTypedData = useSignTypedData();
  const writeContract = useWriteContract();
  const { busy, error, run, clearError } = useTransaction();

  const [payeeKey, setPayeeKey] = useState("");
  const [symbol, setSymbol] = useState(DEFAULT_TOKEN);
  const [amountText, setAmountText] = useState("");
  const { calls, toBase, tokens, token, amount, quote, maxFee, verdict, checks, payoutReady } = useNewPayment(active, {
    payeeKey,
    symbol,
    amountText,
  });
  const { proposed, sharing, share, forget } = useShareProposal();

  function clear() {
    setPayeeKey("");
    setAmountText("");
    setSymbol(DEFAULT_TOKEN);
    clearError();
  }

  async function propose() {
    if (!calls || !address || now === undefined || !client) return;
    forget();
    await run({ start: "Confirm twice in your wallet: sign the payment, then submit it.", failed: "The payment was not proposed." }, async (tx) => {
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
      await tx.confirm(client, hash, `propose reverted (tx ${hash})`);
      tx.done("Your payment is proposed.", etherscanLink(hash));
      clear(); // ready for the next payment, and the same one can't be sent twice by a second click
      void share(proposalPackage(MODULE, HUB_CHAIN_ID, calls, proposal));
    });
  }

  const denied = verdict.data?.decision === DENY;
  return (
    <>
      <SplitPanel awake={denied}>
        <Half className="text-sm">
          <h2 className="text-base text-muted-foreground">New payment</h2>
          {payees.isPending ? (
            <Loading label="Reading the approved payees…" />
          ) : payees.error ? (
            <ErrorText>Could not read the contracts: {shortReason(payees.error)}</ErrorText>
          ) : (
            <fieldset disabled={busy} className="contents">
              <AmountField amount={amountText} onAmount={setAmountText} token={token.symbol} tokens={tokens} onToken={setSymbol} />
              {amountText !== "" && !amount.ok && <ErrorText>{amount.error}</ErrorText>}
              <PayeeSelect payees={active} value={payeeKey} onChange={setPayeeKey} />
              {toBase && quote.data !== undefined && maxFee !== undefined && (
                <p data-testid="payout-fee" className="leading-relaxed text-muted-foreground">
                  Goes to Base Sepolia over CCIP. The fee is {formatUnits(quote.data, 18)} ETH now, paid by the Safe. The proposal allows up to{" "}
                  {formatUnits(maxFee, 18)} ETH in case it rises; what isn&apos;t used returns to the Safe.
                </p>
              )}
              {toBase && <PayoutNotes problems={checks.data?.problems} warnings={checks.data?.warnings} error={quote.error ?? checks.error} />}
              {verdict.error && <ErrorText>Could not ask the engine: {shortReason(verdict.error)}</ErrorText>}
              <div className="mt-auto flex flex-wrap gap-3">
                <Button kind="main" busy={busy} disabled={!calls || !verdict.data || denied || !payoutReady} onClick={propose}>
                  {busy ? "Waiting for your wallet…" : "Sign and submit proposal"}
                </Button>
                <Button kind="quiet" className="px-5" disabled={busy || (payeeKey === "" && amountText === "" && !error)} onClick={clear}>
                  Clear
                </Button>
              </div>
            </fieldset>
          )}
          <ErrorText>{error}</ErrorText>
          {proposed && <ProposalShared proposed={proposed} sharing={sharing} onRetry={() => share(proposed)} />}
        </Half>
        <Half>
          <PaymentRules calls={calls} role={OPERATOR} verdict={calls && verdict.data} empty="Enter a payment to check it" />
        </Half>
      </SplitPanel>
      <BudgetStrip spend={calls && verdict.data && !denied ? verdict.data.usdValue : 0n} />
    </>
  );
}

"use client";

import { useConnection, useReadContract } from "wagmi";

import { ADAPTER, usePayoutChecks } from "@/hooks/usePayoutChecks";
import { useVerdict } from "@/hooks/useVerdict";

import { payeeKeyOf, type PayeeRow } from "@/lib/payees";
import { LANE_TOKENS, maxFeeFor, payoutsIn } from "@/lib/payouts";
import { type Call, payoutCalls, transferCall } from "@/lib/proposal";
import { parseAmount } from "@tpl/shared/amount";
import { HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { roleId } from "@tpl/shared/format";
import { SPOKE_SELECTOR } from "@tpl/shared/policy";
import { TOKENS } from "@tpl/shared/tokens";

const OPERATOR = roleId("OPERATOR");

type Choice = { payeeKey: string; symbol: string; amountText: string };

/**
 * Turns what the operator typed into the Safe's calls, and asks the chain about them: the engine's answer, and for a
 * payee on Base the CCIP fee and the lane (W3, W11c). `calls` stays undefined until everything needed is known.
 */
export function useNewPayment(active: PayeeRow[], { payeeKey, symbol, amountText }: Choice) {
  const { address } = useConnection();
  const chosen = active.find((p) => payeeKeyOf(p) === payeeKey);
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

  return { calls, toBase, tokens, token, amount, quote, maxFee, verdict, checks, payoutReady };
}

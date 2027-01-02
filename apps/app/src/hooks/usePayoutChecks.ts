"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address, PublicClient } from "viem";
import { usePublicClient } from "wagmi";

import { type PayoutLane, payoutProblems, payoutWarnings } from "@/lib/payouts";
import type { Payout } from "@/lib/proposal";
import { SPOKE, spokeClient } from "@/lib/spokeClient";
import { HUB_CHAIN_ID, REFRESH_MS } from "@tpl/shared/contracts";
import { ccipAdapterAbi, ccipAdapterAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { HUB_SELECTOR, SPOKE_SELECTOR } from "@tpl/shared/policy";
import { spokeToken, tokenByAddress } from "@tpl/shared/tokens";

export const ADAPTER = { address: ccipAdapterAddress[HUB_CHAIN_ID], abi: ccipAdapterAbi } as const;

/** Reads both chains and says what would stop or delay these payouts now; also used once more just before executing. */
export async function readPayoutChecks(hub: PublicClient, payouts: Payout[]): Promise<{ problems: string[]; warnings: string[] }> {
  const tokens = [...new Set(payouts.map((payout) => payout.token.toLowerCase() as Address))];
  const [quotes, safeEth, sendingPaused, receivingPaused, available] = await Promise.all([
    Promise.all(
      payouts.map(({ chainSelector, payee, token, amount }) =>
        hub.readContract({ ...ADAPTER, functionName: "quotePayout", args: [chainSelector, payee, token, amount] }),
      ),
    ),
    hub.getBalance({ address: treasurySafeAddress[HUB_CHAIN_ID] }),
    hub.readContract({ ...ADAPTER, functionName: "isLanePaused", args: [SPOKE_SELECTOR] }),
    spokeClient.readContract({ ...SPOKE, functionName: "isLanePaused", args: [HUB_SELECTOR] }),
    Promise.all(
      tokens.map((token) => {
        const onBase = spokeToken(tokenByAddress(token));
        return onBase ? spokeClient.readContract({ ...SPOKE, functionName: "laneAvailable", args: [HUB_SELECTOR, onBase.address] }) : 0n;
      }),
    ),
  ]);
  const lane: PayoutLane = { sendingPaused, receivingPaused, available: Object.fromEntries(tokens.map((token, i) => [token, available[i] ?? 0n])) };
  return { problems: payoutProblems({ payouts, quotes, safeEth, lane }), warnings: payoutWarnings(payouts, lane) };
}

/** `readPayoutChecks`, kept up to date while a proposal is on screen. Does nothing without payouts. */
export function usePayoutChecks(payouts: Payout[]) {
  const hub = usePublicClient({ chainId: HUB_CHAIN_ID });
  return useQuery({
    queryKey: ["payout-checks", payouts.map((p) => [p.chainSelector, p.payee, p.token, p.amount, p.maxFee].join(":"))],
    enabled: payouts.length > 0 && hub !== undefined,
    refetchInterval: REFRESH_MS,
    queryFn: () => readPayoutChecks(hub as PublicClient, payouts),
  });
}

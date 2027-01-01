"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address, Hex, PublicClient } from "viem";
import { usePublicClient } from "wagmi";

import { ADAPTER } from "@/hooks/usePayoutChecks";

import { scanRanges } from "@/lib/logScan";
import { firstArrivalBlock, type Landing, payoutStage, type PayoutStage } from "@/lib/payouts";
import { SPOKE, spokeClient } from "@/lib/spokeClient";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { SPOKE_SELECTOR } from "@tpl/shared/policy";

export const PAYOUTS_KEY = ["payouts-to-base"] as const;
/** A day of 12-second Sepolia blocks. Older payouts leave the list; the CCIP explorer keeps them. */
const SENT_LOOKBACK_BLOCKS = 7_200n;
const REFRESH_MS = 30_000; // a payout takes minutes, and each refresh reads the events of two chains

export type SentPayout = {
  messageId: Hex;
  payee: Address;
  token: Address;
  amount: bigint;
  tx: Hex;
  sentAt: bigint;
  stage: PayoutStage;
  landing: Landing | undefined;
};

/** Payouts known to be delivered, so the next refresh doesn't search for them again. Lives as long as the tab. */
const delivered = new Map<Hex, Landing>();

/** What the gateway on Base reported for these messages. */
async function readLandings(messageIds: Hex[], oldestSentAt: bigint): Promise<Map<Hex, Landing>> {
  const latest = await spokeClient.getBlock();
  const found = await scanRanges(firstArrivalBlock(oldestSentAt, latest), latest.number, async (fromBlock, toBlock) => {
    const range = { args: { messageId: messageIds }, fromBlock, toBlock, strict: true } as const;
    const [paid, held] = await Promise.all([
      spokeClient.getContractEvents({ ...SPOKE, eventName: "Delivered", ...range }),
      spokeClient.getContractEvents({ ...SPOKE, eventName: "DeliveryHeld", ...range }),
    ]);
    return [
      ...paid.map((log) => ({ messageId: log.args.messageId, landing: { kind: "delivered", tx: log.transactionHash } satisfies Landing })),
      ...held.map((log) => ({
        messageId: log.args.messageId,
        landing: { kind: "held", tx: log.transactionHash, heldId: log.args.heldId, reason: log.args.reason, released: false } satisfies Landing,
      })),
    ];
  });
  const landings = new Map<Hex, Landing>();
  for (const { messageId, landing } of found) {
    if (landing.kind === "held") {
      // The gateway deletes a held delivery when it pays it out
      const waiting = await spokeClient.readContract({ ...SPOKE, functionName: "heldDelivery", args: [landing.heldId] });
      landings.set(messageId, { ...landing, released: waiting.amount === 0n });
    } else {
      landings.set(messageId, landing);
    }
  }
  return landings;
}

/** Payouts to Base sent in the last day, newest first, matched to what happened on Base by CCIP message id. */
export async function readPayouts(hub: PublicClient): Promise<SentPayout[]> {
  const latest = await hub.getBlockNumber({ cacheTime: 0 });
  const logs = await scanRanges(latest > SENT_LOOKBACK_BLOCKS ? latest - SENT_LOOKBACK_BLOCKS : 0n, latest, (fromBlock, toBlock) =>
    hub.getContractEvents({ ...ADAPTER, eventName: "PayoutSent", args: { chainSelector: SPOKE_SELECTOR }, fromBlock, toBlock, strict: true }),
  );
  if (logs.length === 0) return [];
  const [finalized, blocks] = await Promise.all([
    hub.getBlock({ blockTag: "finalized" }),
    Promise.all(logs.map((log) => hub.getBlock({ blockNumber: log.blockNumber }))),
  ]);
  const sent = logs.map((log, i) => ({ ...log.args, tx: log.transactionHash, block: log.blockNumber, sentAt: blocks[i]!.timestamp }));

  const open = sent.filter((payout) => !delivered.has(payout.messageId));
  const landings =
    open.length > 0
      ? await readLandings(
          open.map((payout) => payout.messageId),
          open[0]!.sentAt, // logs come oldest first
        )
      : new Map<Hex, Landing>();

  return sent
    .map(({ messageId, payee, token, amount, tx, block, sentAt }) => {
      const landing = delivered.get(messageId) ?? landings.get(messageId);
      const stage = payoutStage(block, finalized.number, landing);
      if (landing && stage === "DELIVERED") delivered.set(messageId, landing);
      return { messageId, payee, token, amount, tx, sentAt, stage, landing };
    })
    .reverse();
}

export function usePayouts() {
  const hub = usePublicClient({ chainId: HUB_CHAIN_ID });
  return useQuery({
    queryKey: PAYOUTS_KEY,
    enabled: hub !== undefined,
    refetchInterval: REFRESH_MS,
    queryFn: () => readPayouts(hub as PublicClient),
  });
}

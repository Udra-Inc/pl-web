import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import type { Address, PublicClient } from "viem";
import { useBalance, usePublicClient, useReadContract, useReadContracts } from "wagmi";

import { SPOKE } from "@/hooks/useInvoice";

import { ARRIVED_LOOKBACK_BLOCKS, type LaneState, lookbackFrom, onTheWay, SENT_LOOKBACK_BLOCKS, type SentPayment } from "@/lib/crossChain";
import { HUB_CHAIN_ID, REFRESH_MS, SPOKE_CHAIN_ID } from "@tpl/shared/contracts";
import { ccipAdapterAbi, ccipAdapterAddress } from "@tpl/shared/generated";
import type { Invoice } from "@tpl/shared/invoices";
import { HUB_SELECTOR, SPOKE_SELECTOR } from "@tpl/shared/policy";
import type { Token } from "@tpl/shared/tokens";

const ADAPTER = { address: ccipAdapterAddress[HUB_CHAIN_ID], abi: ccipAdapterAbi, chainId: HUB_CHAIN_ID } as const;
const SENT_KEY = "sent-from-base";

/** Reads what is travelling right now (see `useOnTheWay`); also used once more just before a payment is sent. */
export async function readOnTheWay(spoke: PublicClient, hub: PublicClient, invoiceId: bigint): Promise<SentPayment[]> {
  const logs = await spoke.getContractEvents({
    ...SPOKE,
    eventName: "InvoicePaymentSent",
    args: { invoiceId },
    fromBlock: lookbackFrom(await spoke.getBlockNumber({ cacheTime: 0 }), SENT_LOOKBACK_BLOCKS),
    strict: true,
  });
  const sent = logs.map((log) => ({ messageId: log.args.messageId, amount: log.args.amount, tx: log.transactionHash }));
  if (sent.length === 0) return [];
  const received = await hub.getContractEvents({
    ...ADAPTER,
    eventName: "PaymentReceived",
    args: { messageId: sent.map((payment) => payment.messageId) },
    fromBlock: lookbackFrom(await hub.getBlockNumber({ cacheTime: 0 }), ARRIVED_LOOKBACK_BLOCKS),
    strict: true,
  });
  return onTheWay(
    sent,
    received.map((log) => log.args.messageId),
  );
}

/**
 * Payments for this invoice that left Base and haven't arrived (W11b). Read from both chains, not from this browser, so
 * a payment made on another device counts too: the gateway's `InvoicePaymentSent` minus the adapter's
 * `PaymentReceived`, by CCIP message id.
 */
export function useOnTheWay(invoiceId: bigint, enabled: boolean) {
  const spoke = usePublicClient({ chainId: SPOKE_CHAIN_ID });
  const hub = usePublicClient({ chainId: HUB_CHAIN_ID });
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [SENT_KEY, invoiceId.toString()],
    enabled: enabled && spoke !== undefined && hub !== undefined,
    refetchInterval: REFRESH_MS,
    queryFn: () => readOnTheWay(spoke as PublicClient, hub as PublicClient, invoiceId),
  });
  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: [SENT_KEY] }), [queryClient]);
  return { payments: query.data, error: query.error, refresh };
}

/** The CCIP fee for this payment, the wallet's ETH on Base to pay it with, and whether the lane is open both ways. */
export function useSpokeQuote(invoice: Invoice, hubToken: Address, token: Token, account: Address | undefined, amount: bigint | undefined) {
  const quote = useReadContract({
    ...SPOKE,
    functionName: "quotePayInvoice",
    args: account && amount ? [invoice.id, account, token.address, amount] : undefined,
    query: { enabled: account !== undefined && amount !== undefined, refetchInterval: REFRESH_MS },
  });
  const eth = useBalance({ address: account, chainId: SPOKE_CHAIN_ID, query: { enabled: account !== undefined, refetchInterval: REFRESH_MS } });
  const lanes = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      { ...SPOKE, functionName: "isLanePaused", args: [HUB_SELECTOR] },
      { ...ADAPTER, functionName: "isLanePaused", args: [SPOKE_SELECTOR] },
      { ...ADAPTER, functionName: "laneAvailable", args: [SPOKE_SELECTOR, hubToken] },
    ],
  });
  const lane: LaneState | undefined = lanes.data && { sendingPaused: lanes.data[0], receivingPaused: lanes.data[1], available: lanes.data[2] };
  return { fee: quote.data, feeError: quote.error, ethBalance: eth.data?.value, lane };
}

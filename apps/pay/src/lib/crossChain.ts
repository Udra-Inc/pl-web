import type { Hex } from "viem";
import { formatUnits } from "viem";

/**
 * Paying a hub invoice from Base (W11b): the tokens and the message travel over CCIP, so the hub hears about the
 * payment only when it arrives. Until then the invoice still looks unpaid. These rules keep a payer from paying twice
 * in that gap, and say what the extra step costs. Pure; the reads live in `useSpokePayment`.
 */

/** How far back to look on Base for payments not yet arrived: ~5 hours of 2-second blocks, one log request. */
export const SENT_LOOKBACK_BLOCKS = 9_000n;
/** The same ~5 hours on the hub (12-second blocks), with room to spare. */
export const ARRIVED_LOOKBACK_BLOCKS = 3_000n;
/** The fee can move before the transaction lands; the gateway returns what it didn't use. */
const FEE_BUFFER_PERCENT = 110n;
/** Delivery waits until Base is final on Ethereum; an invoice due sooner than this may be late on arrival. */
const DELIVERY_MARGIN_SECONDS = 3_600n;

export type SentPayment = { messageId: Hex; amount: bigint; tx: Hex };

/** Payments that left Base and haven't reached the hub, matched by CCIP message id (exact, from both contracts' events). */
export function onTheWay(sent: SentPayment[], arrived: readonly Hex[]): SentPayment[] {
  const landed = new Set(arrived.map((id) => id.toLowerCase()));
  return sent.filter((payment) => !landed.has(payment.messageId.toLowerCase()));
}

export function totalAmount(payments: SentPayment[]): bigint {
  return payments.reduce((sum, payment) => sum + payment.amount, 0n);
}

/** First block to search, never below 0 (a fresh local chain is short). */
export function lookbackFrom(latest: bigint, blocks: bigint): bigint {
  return latest > blocks ? latest - blocks : 0n;
}

/** ETH to send with the payment: the quoted CCIP fee plus a buffer. */
export function feeToSend(fee: bigint): bigint {
  return (fee * FEE_BUFFER_PERCENT) / 100n;
}

/** "0.000979 ETH": six decimals, rounded up, so the page never shows less than the fee. */
export function formatFee(wei: bigint): string {
  const STEP = 10n ** 12n;
  return `${formatUnits(((wei + STEP - 1n) / STEP) * STEP, 18)} ETH`;
}

export type LaneState = {
  sendingPaused: boolean; // the gateway on Base refuses to send
  receivingPaused: boolean; // the hub keeps what arrives for review
  available: bigint; // what the hub's daily limit still lets through, in token units
};

/** Why a payment from Base can't be sent now; null if it can. */
export function spokeProblem(input: { lane: LaneState | undefined; fee: bigint | undefined; ethBalance: bigint | undefined }): string | null {
  const { lane, fee, ethBalance } = input;
  if (lane?.sendingPaused) return "Payments from Base Sepolia are paused right now. Try again later.";
  if (fee !== undefined && ethBalance !== undefined && ethBalance < feeToSend(fee)) {
    return `Your wallet needs about ${formatFee(feeToSend(fee))} on Base Sepolia for the cross-chain fee, plus a little for gas.`;
  }
  return null;
}

/** What will happen to a payment from Base that goes ahead but won't clear by itself on arrival. */
export function spokeWarnings(input: { lane: LaneState | undefined; amount: bigint | undefined; dueDate: bigint; now: bigint }): string[] {
  const { lane, amount, dueDate, now } = input;
  const warnings: string[] = [];
  if (lane?.receivingPaused) {
    warnings.push("The treasury has paused incoming cross-chain payments: this one will be held for review when it arrives.");
  } else if (lane && amount !== undefined && amount > lane.available) {
    warnings.push("This is more than the treasury's daily cross-chain limit still allows: it will be held for review when it arrives.");
  }
  if (now <= dueDate && now + DELIVERY_MARGIN_SECONDS > dueDate) {
    warnings.push("This invoice is due very soon: the payment may arrive after the due date and be held for review.");
  }
  return warnings;
}

import { formatUnits, type Address, type Hex } from "viem";
import { chainName, SPOKE_SELECTOR } from "@tpl/shared/policy";
import { spokeToken, type Token, tokenByAddress, TOKENS } from "@tpl/shared/tokens";
import { describePayments, type Call, type Payout } from "./proposal";

/**
 * Paying a payee on Base from the Safe (W11c). The money leaves the Safe when the proposal executes, and reaches the
 * payee when CCIP delivers the message: usually minutes later, sometimes held on Base for a while. Pure rules; the
 * reads live in `usePayoutChecks` and `usePayouts`.
 */

/** The tokens the lane to Base carries. */
export const LANE_TOKENS: readonly Token[] = TOKENS.filter((token) => spokeToken(token) !== undefined);

/**
 * The fee is part of what approvers sign, so it can't change later, but execution may come hours after the proposal.
 * Twice today's fee leaves room for it to rise; the adapter returns the unused part to the Safe in the same transaction.
 */
const MAX_FEE_PERCENT = 200n;
/** Rounded up to 0.0001 ETH: easy to read, and small fee moves don't change the calls while the form is open. */
const FEE_STEP = 10n ** 14n;

export function maxFeeFor(quote: bigint): bigint {
  const wanted = (quote * MAX_FEE_PERCENT) / 100n;
  return ((wanted + FEE_STEP - 1n) / FEE_STEP) * FEE_STEP;
}

/** The payouts among a proposal's calls; plain payments and unknown calls are left out. */
export function payoutsIn(calls: readonly Call[] | undefined): Payout[] {
  return describePayments(calls ?? []).filter((payment) => payment.kind === "payout");
}

/** Why a payout can never arrive, whatever the fee: the lane doesn't go there, or doesn't carry the token. */
export function routeProblem(payout: Payout): string | null {
  if (payout.chainSelector !== SPOKE_SELECTOR) return `Payouts to ${chainName(payout.chainSelector)} aren't supported`;
  if (!LANE_TOKENS.some((token) => token.address.toLowerCase() === payout.token.toLowerCase())) {
    return `${tokenByAddress(payout.token)?.symbol ?? payout.token} can't be sent to ${chainName(payout.chainSelector)}`;
  }
  return null;
}

export type PayoutLane = {
  sendingPaused: boolean; // the adapter on Sepolia refuses to send
  receivingPaused: boolean; // the gateway on Base keeps what arrives
  available: Record<Address, bigint>; // by hub token, lower case: what Base's daily limit still lets through
};

/** Why a proposal with payouts would fail if it was executed now: nothing would be paid, and the sender would lose the gas. */
export function payoutProblems(input: { payouts: Payout[]; quotes: bigint[]; safeEth: bigint; lane: PayoutLane }): string[] {
  const { payouts, quotes, safeEth, lane } = input;
  if (payouts.length === 0) return [];
  const problems: string[] = [];
  if (lane.sendingPaused) problems.push("Sending to Base Sepolia is paused right now");
  payouts.forEach((payout, i) => {
    const quote = quotes[i];
    if (quote !== undefined && quote > payout.maxFee) {
      problems.push(
        `The cross-chain fee is now ${eth(quote)}, more than the ${eth(payout.maxFee)} this proposal allows: wait for it to fall, or propose again`,
      );
    }
  });
  const needed = payouts.reduce((sum, payout) => sum + payout.maxFee, 0n);
  if (safeEth < needed) problems.push(`The Safe has ${eth(safeEth)}, but needs ${eth(needed)} at hand for the cross-chain fee`);
  return problems;
}

/** What will delay a payout that does go out: it arrives on Base and is held there. */
export function payoutWarnings(payouts: Payout[], lane: PayoutLane): string[] {
  if (payouts.length === 0) return [];
  if (lane.receivingPaused) return ["Base Sepolia has paused what arrives from Sepolia: this payment will be held there until it reopens."];
  const totals = new Map<Address, bigint>();
  for (const { token, amount } of payouts) {
    const key = token.toLowerCase() as Address;
    totals.set(key, (totals.get(key) ?? 0n) + amount);
  }
  const over = [...totals].some(([token, total]) => total > (lane.available[token] ?? 0n));
  return over ? ["This is more than Base Sepolia's daily limit still allows: it will be held there until the limit refills."] : [];
}

function eth(wei: bigint): string {
  return `${formatUnits(wei, 18)} ETH`;
}

// ---------- following a payout ----------

export type Landing = { kind: "delivered"; tx: Hex } | { kind: "held"; tx: Hex; heldId: bigint; reason: Hex; released: boolean };
export type PayoutStage = "SENT" | "IN_TRANSIT" | "HELD" | "DELIVERED";

/**
 * Where a payout is. CCIP picks a message up only once its Sepolia block is final, so until then it is just SENT; after
 * that it is IN_TRANSIT until the gateway on Base reports it, delivered or held. A held one that was released has
 * reached its payee.
 */
export function payoutStage(sentBlock: bigint, finalizedBlock: bigint, landing: Landing | undefined): PayoutStage {
  if (landing?.kind === "delivered") return "DELIVERED";
  if (landing?.kind === "held") return landing.released ? "DELIVERED" : "HELD";
  return sentBlock <= finalizedBlock ? "IN_TRANSIT" : "SENT";
}

const SPOKE_BLOCK_SECONDS = 2n;
/** An hour of Base blocks: room for clocks that don't agree. */
const SPOKE_MARGIN_BLOCKS = 1_800n;

/** The first block on Base where a payout sent at `sentAt` can have arrived: Base makes a block every 2 seconds. */
export function firstArrivalBlock(sentAt: bigint, latest: { number: bigint; timestamp: bigint }): bigint {
  const age = latest.timestamp > sentAt ? latest.timestamp - sentAt : 0n;
  const back = age / SPOKE_BLOCK_SECONDS + SPOKE_MARGIN_BLOCKS;
  return latest.number > back ? latest.number - back : 0n;
}

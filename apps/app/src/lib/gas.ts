/**
 * Gas for a call that asks the engine or sends over CCIP: the estimate plus half (unused gas isn't charged). Two reasons:
 * the engine's budgets refill with time, so the same call can need a little more one block later; and Sepolia charges
 * temporary storage first and credits it later.
 */
const GAS_MARGIN_PERCENT = 150n;

export function withGasMargin(estimate: bigint): bigint {
  return (estimate * GAS_MARGIN_PERCENT) / 100n;
}

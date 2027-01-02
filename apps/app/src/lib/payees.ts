import type { Address, Hex } from "viem";

/** One PayeeAdded / PayeeRemoved event, already decoded, in chain order. */
export type PayeeEvent =
  | { kind: "added"; chainSelector: bigint; payee: Address; activatesAt: bigint; labelHash: Hex }
  | { kind: "removed"; chainSelector: bigint; payee: Address };

export type PayeeRow = {
  chainSelector: bigint;
  payee: Address;
  activatesAt: bigint; // [seconds]
  labelHash: Hex;
};

/**
 * The engine has no list function (a mapping only), so the list is rebuilt from its events: the last event per
 * (chain, payee) wins; a removal drops the row; a re-add after a removal brings it back with the new activation time.
 * Events must be in chain order (block, then log index).
 */
export function currentPayees(events: PayeeEvent[]): PayeeRow[] {
  const rows = new Map<string, PayeeRow>();
  for (const e of events) {
    const key = `${e.chainSelector}:${e.payee.toLowerCase()}`;
    if (e.kind === "removed") {
      rows.delete(key);
      continue;
    }
    rows.set(key, { chainSelector: e.chainSelector, payee: e.payee, activatesAt: e.activatesAt, labelHash: e.labelHash });
  }
  return [...rows.values()];
}

/** Chain + address: the same address can be a payee on both chains. */
export function payeeKeyOf(row: Pick<PayeeRow, "chainSelector" | "payee">): string {
  return `${row.chainSelector}:${row.payee}`;
}

/** Active once `now >= activatesAt` (the engine's activation delay, D12). */
export function isActive(row: PayeeRow, now: bigint): boolean {
  return now >= row.activatesAt;
}

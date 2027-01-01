import { formatUnits, stringToHex, type Hex } from "viem";

/** USD values on-chain are usd18: USD × 1e18 (05b §1.10). */
const USD_DECIMALS = 18;
const CENTS = 2;

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: CENTS,
  maximumFractionDigits: CENTS,
});

/** usd18 → "$1,000.00". Display only: Intl rounds to the nearest cent. */
export function formatUsd18(usd18: bigint): string {
  return usdFormatter.format(Number(formatUnits(usd18, USD_DECIMALS)));
}

/** A token amount in its smallest unit → "1,234.5678" (at most 4 decimals shown). */
export function formatToken(amount: bigint, decimals: number): string {
  const MAX_SHOWN_DECIMALS = 4;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: MAX_SHOWN_DECIMALS }).format(Number(formatUnits(amount, decimals)));
}

/** Chain time in seconds → "2026-01-31", in UTC. */
export function formatDay(seconds: bigint): string {
  return new Date(Number(seconds) * 1000).toISOString().slice(0, 10);
}

/** "0x1234…abcd" */
export function shortAddress(address: string): string {
  const HEAD = 6; // "0x" + 4 hex digits
  const TAIL = 4;
  return `${address.slice(0, HEAD)}…${address.slice(-TAIL)}`;
}

/** Engine ids are readable bytes32 strings: roles ("OPERATOR", D55), bucket ids ("GLOBAL"), pause scopes ("PAUSE_ALL"). */
export function roleId(name: string): Hex {
  return stringToHex(name, { size: 32 });
}

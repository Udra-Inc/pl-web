import { parseUnits } from "viem";

export type ParsedAmount = { ok: true; value: bigint } | { ok: false; error: string };

/** A positive amount typed by a person, in whole tokens ("12.5"), to the token's smallest unit. */
export function parseAmount(text: string, decimals: number): ParsedAmount {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, error: "Enter an amount" };
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return { ok: false, error: "Use digits and one dot, e.g. 250.50" };
  const fraction = trimmed.split(".")[1] ?? "";
  if (fraction.length > decimals) return { ok: false, error: `At most ${decimals} decimals for this token` };
  const value = parseUnits(trimmed, decimals);
  if (value === 0n) return { ok: false, error: "The amount must be more than 0" };
  return { ok: true, value };
}

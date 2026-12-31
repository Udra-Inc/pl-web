import { describePayments, type Call } from "@/lib/proposal";
import { formatToken } from "@tpl/shared/format";
import { NATIVE_ETH } from "@tpl/shared/policy";
import { tokenByAddress } from "@tpl/shared/tokens";

/** The amount to show large when the calls are one plain payment of a known token; undefined for anything else. */
export function singlePayment(calls: readonly Call[]): { amount: string; symbol: string } | undefined {
  const [payment, ...others] = describePayments(calls);
  if (!payment || others.length > 0 || payment.kind === "unknown") return undefined;
  const token = tokenByAddress(payment.kind === "eth" ? NATIVE_ETH : payment.token);
  return token && { amount: formatToken(payment.amount, token.decimals), symbol: token.symbol };
}

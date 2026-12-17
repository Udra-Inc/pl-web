import { formatToken, shortAddress } from "@tpl/shared/format";
import { describeCall, type Call } from "@/lib/proposal";
import { tokenByAddress } from "@tpl/shared/tokens";

const ETH_DECIMALS = 18;

/** The calls in plain words: what approvers check before signing, since their wallet shows only hashes (W3). */
export function PaymentSummary({ calls }: { calls: Call[] }) {
  return (
    <ul className="grid gap-1 text-sm">
      {calls.map((call, i) => {
        const d = describeCall(call);
        if (d.kind === "eth") {
          return (
            <li key={i}>
              Pay <strong>{formatToken(d.amount, ETH_DECIMALS)} ETH</strong> to <span className="font-mono">{shortAddress(d.to)}</span>
            </li>
          );
        }
        if (d.kind === "erc20") {
          const token = tokenByAddress(d.token);
          if (!token) {
            return (
              <li key={i} className="text-red-600">
                Transfer of an unknown token {d.token}: don&apos;t sign
              </li>
            );
          }
          return (
            <li key={i}>
              Pay <strong>{formatToken(d.amount, token.decimals)} {token.symbol}</strong> to{" "}
              <span className="font-mono">{shortAddress(d.to)}</span> <span className="font-mono opacity-60">({d.to})</span>
            </li>
          );
        }
        return (
          <li key={i} className="text-red-600">
            Call {i + 1} is not a plain payment: don&apos;t sign
          </li>
        );
      })}
    </ul>
  );
}

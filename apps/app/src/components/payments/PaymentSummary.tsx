import { formatUnits } from "viem";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { formatToken, shortAddress } from "@tpl/shared/format";
import { ccipAdapterAddress } from "@tpl/shared/generated";
import { routeProblem } from "@/lib/payouts";
import { chainName } from "@tpl/shared/policy";
import { describePayments, type Call } from "@/lib/proposal";
import { tokenByAddress } from "@tpl/shared/tokens";

const ETH_DECIMALS = 18;

/** The calls in plain words: what approvers check before signing, since their wallet shows only hashes (W3). */
export function PaymentSummary({ calls }: { calls: Call[] }) {
  return (
    <ul className="grid gap-1 text-sm">
      {describePayments(calls).map((d, i) => {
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
              <span className="font-mono">{shortAddress(d.to)}</span> <span className="font-mono break-all opacity-60">({d.to})</span>
            </li>
          );
        }
        if (d.kind === "payout") {
          const token = tokenByAddress(d.token);
          const ours = d.adapter.toLowerCase() === ccipAdapterAddress[HUB_CHAIN_ID].toLowerCase();
          if (!ours || !token || routeProblem(d)) {
            return (
              <li key={i} className="text-red-600">
                {ours ? (routeProblem(d) ?? `Payout of an unknown token ${d.token}`) : `Payout through an unknown contract ${d.adapter}`}: don&apos;t sign
              </li>
            );
          }
          return (
            <li key={i}>
              Pay <strong>{formatUnits(d.amount, token.decimals)} {token.symbol}</strong> to{" "}
              <span className="font-mono">{shortAddress(d.payee)}</span> on <strong>{chainName(d.chainSelector)}</strong>{" "}
              <span className="font-mono break-all opacity-60">({d.payee})</span>, with up to {formatUnits(d.maxFee, ETH_DECIMALS)} ETH for the cross-chain fee
            </li>
          );
        }
        return (
          <li key={i} className="text-red-600">
            Payment {i + 1} is not a plain payment: don&apos;t sign
          </li>
        );
      })}
    </ul>
  );
}

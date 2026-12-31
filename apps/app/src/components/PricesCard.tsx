"use client";

import { useReadContracts } from "wagmi";
import { Quiet } from "@/components/Card";
import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { formatUsd18 } from "@tpl/shared/format";
import { priceStatusLabel } from "@tpl/shared/policy";
import { TOKENS } from "@tpl/shared/tokens";

const ONE = (decimals: number) => 10n ** BigInt(decimals);

/**
 * The value the engine gives one whole token right now, and the price status behind it (C12, D38–D40).
 * Anything but OK raises a payment to NEEDS_APPROVAL; an unpriced token (value $0) is DENY for everyone (W2).
 */
export function PricesCard() {
  const { data, error, isPending } = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH_MS },
    contracts: [
      // One entry per TOKENS item, same order (written out so each read keeps its own type).
      { ...ENGINE, functionName: "usdValue", args: [TOKENS[0].address, ONE(TOKENS[0].decimals)] },
      { ...ENGINE, functionName: "usdValue", args: [TOKENS[1].address, ONE(TOKENS[1].decimals)] },
      { ...ENGINE, functionName: "usdValue", args: [TOKENS[2].address, ONE(TOKENS[2].decimals)] },
      { ...ENGINE, functionName: "usdValue", args: [TOKENS[3].address, ONE(TOKENS[3].decimals)] },
    ],
  });

  return (
    <Quiet title="Prices" isPending={isPending} error={error}>
      {data && (
        <dl className="rows text-sm">
          {TOKENS.map((token, i) => {
            const [usd18, status] = data[i];
            const label = priceStatusLabel(status);
            return (
              <div key={token.symbol}>
                <dt>{token.symbol}</dt>
                <dd>
                  {formatUsd18(usd18)}
                  {label !== "OK" && <span className="text-warning"> {label}</span>}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </Quiet>
  );
}

"use client";

import { useReadContracts } from "wagmi";

import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { formatUsd18 } from "@tpl/shared/format";
import { priceStatusLabel } from "@tpl/shared/policy";
import { TOKENS } from "@tpl/shared/tokens";

import { Row, Rows } from "@tpl/ui/molecules/Rows";
import { Quiet } from "@tpl/ui/molecules/Section";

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
        <Rows className="text-sm">
          {TOKENS.map((token, i) => {
            const [usd18, status] = data[i];
            const label = priceStatusLabel(status);
            return (
              <Row key={token.symbol} label={token.symbol}>
                {formatUsd18(usd18)}
                {label !== "OK" && <span className="text-warning"> {label}</span>}
              </Row>
            );
          })}
        </Rows>
      )}
    </Quiet>
  );
}

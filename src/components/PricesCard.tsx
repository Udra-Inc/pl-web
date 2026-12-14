"use client";

import { useReadContracts } from "wagmi";
import { Card } from "@/components/Card";
import { ccipBnmAddress, usdcAddress, wethAddress } from "@/contracts/generated";
import { ENGINE, HUB_CHAIN_ID, REFRESH_MS } from "@/lib/contracts";
import { formatUsd18 } from "@/lib/format";
import { NATIVE_ETH, priceStatusLabel } from "@/lib/policy";

const ETH_DECIMALS = 18;
const USDC_DECIMALS = 6;
const ONE = (decimals: number) => 10n ** BigInt(decimals);

const TOKENS = [
  { symbol: "ETH", address: NATIVE_ETH, decimals: ETH_DECIMALS },
  { symbol: "WETH", address: wethAddress[HUB_CHAIN_ID], decimals: ETH_DECIMALS },
  { symbol: "USDC", address: usdcAddress[HUB_CHAIN_ID], decimals: USDC_DECIMALS },
  { symbol: "CCIP-BnM", address: ccipBnmAddress[HUB_CHAIN_ID], decimals: ETH_DECIMALS },
] as const;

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
    <Card title="Prices the engine uses" isPending={isPending} error={error}>
      {data && (
        <table className="w-full text-sm">
          <thead className="text-left opacity-70">
            <tr>
              <th className="py-1 font-normal">Token</th>
              <th className="py-1 font-normal">Value of 1</th>
              <th className="py-1 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {TOKENS.map((token, i) => {
              const [usd18, status] = data[i];
              const label = priceStatusLabel(status);
              return (
                <tr key={token.symbol} className="border-t border-black/5 dark:border-white/10">
                  <td className="py-2 font-mono">{token.symbol}</td>
                  <td className="py-2">{formatUsd18(usd18)}</td>
                  <td className={label === "OK" ? "py-2" : "py-2 font-medium text-amber-700"}>{label}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}

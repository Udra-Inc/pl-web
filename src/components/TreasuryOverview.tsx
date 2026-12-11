"use client";

import { useConnection, useReadContracts } from "wagmi";
import { sepolia } from "wagmi/chains";
import { policyEngineAddress, policyEngineAbi, treasurySafeAddress, usdcAbi, usdcAddress } from "@/contracts/generated";
import { formatToken, formatUsd18, roleId, shortAddress } from "@/lib/format";

const CHAIN = sepolia.id;
const ENGINE = { address: policyEngineAddress[CHAIN], abi: policyEngineAbi, chainId: CHAIN } as const;
const SAFE = treasurySafeAddress[CHAIN];
const USDC_DECIMALS = 6;
const SHOWN_ROLES = ["OPERATOR", "APPROVER", "CLEARER"] as const;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

/** W1 proof that reads work: the Safe, its USDC balance, the hard cap, and the connected wallet's roles. */
export function TreasuryOverview() {
  const { address } = useConnection();
  const account = address ?? ZERO_ADDRESS;

  const { data, error, isPending } = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...ENGINE, functionName: "hardCapUsd" },
      { address: usdcAddress[CHAIN], abi: usdcAbi, chainId: CHAIN, functionName: "balanceOf", args: [SAFE] },
      // One entry per SHOWN_ROLES item, same order (written out so each read keeps its own type).
      { ...ENGINE, functionName: "hasRole", args: [roleId("OPERATOR"), account] },
      { ...ENGINE, functionName: "hasRole", args: [roleId("APPROVER"), account] },
      { ...ENGINE, functionName: "hasRole", args: [roleId("CLEARER"), account] },
    ],
  });

  if (isPending) return <p className="text-sm opacity-70">Reading Sepolia…</p>;
  if (error) return <p className="text-sm text-red-600">Could not read the contracts: {error.message}</p>;

  const [hardCap, safeUsdc, ...hasRoles] = data;
  const myRoles = SHOWN_ROLES.filter((_, i) => hasRoles[i]);

  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
      <dt className="opacity-70">Treasury Safe</dt>
      <dd className="font-mono">{shortAddress(SAFE)}</dd>
      <dt className="opacity-70">Safe USDC</dt>
      <dd>{formatToken(safeUsdc, USDC_DECIMALS)}</dd>
      <dt className="opacity-70">Hard cap per payment</dt>
      <dd>{formatUsd18(hardCap)}</dd>
      <dt className="opacity-70">Your roles</dt>
      <dd>{address ? myRoles.join(", ") || "none" : "connect a wallet"}</dd>
    </dl>
  );
}

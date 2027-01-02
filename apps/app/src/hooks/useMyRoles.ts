"use client";

import type { Address } from "viem";
import { useConnection, useReadContracts } from "wagmi";

import { accessFor, type MyRoles } from "@/lib/access";
import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { roleId } from "@tpl/shared/format";

/** The connected account's roles in the engine (D55). `undefined` while loading or disconnected. */
export function useMyRoles(account: Address | undefined) {
  const holder = account ?? "0x0000000000000000000000000000000000000000";
  const { data, error } = useReadContracts({
    allowFailure: false,
    query: { enabled: Boolean(account), refetchInterval: REFRESH_MS },
    contracts: [
      { ...ENGINE, functionName: "hasRole", args: [roleId("OPERATOR"), holder] },
      { ...ENGINE, functionName: "hasRole", args: [roleId("APPROVER"), holder] },
      { ...ENGINE, functionName: "hasRole", args: [roleId("AGENT"), holder] },
      { ...ENGINE, functionName: "hasRole", args: [roleId("CLEARER"), holder] },
    ],
  });
  const roles: MyRoles | undefined = account && data ? { operator: data[0], approver: data[1], agent: data[2], clearer: data[3] } : undefined;
  return { roles, error };
}

/** What the connected wallet may see and do here (W12). `isLoading`: connected, but its roles aren't read yet. */
export function useAccess() {
  const { address, status } = useConnection();
  const { roles, error } = useMyRoles(address);
  const connecting = status === "connecting" || status === "reconnecting";
  return { address, roles, error, access: accessFor(roles), isLoading: connecting || (Boolean(address) && !roles && !error) };
}

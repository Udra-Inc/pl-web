"use client";

import type { Address } from "viem";
import { useReadContracts } from "wagmi";
import { ENGINE, REFRESH_MS } from "@tpl/shared/contracts";
import { roleId } from "@tpl/shared/format";

/** The connected account's payment roles in the engine (D55). `undefined` while loading or disconnected. */
export function useMyRoles(account: Address | undefined) {
  const holder = account ?? "0x0000000000000000000000000000000000000000";
  const { data, error } = useReadContracts({
    allowFailure: false,
    query: { enabled: Boolean(account), refetchInterval: REFRESH_MS },
    contracts: [
      { ...ENGINE, functionName: "hasRole", args: [roleId("OPERATOR"), holder] },
      { ...ENGINE, functionName: "hasRole", args: [roleId("APPROVER"), holder] },
      { ...ENGINE, functionName: "hasRole", args: [roleId("AGENT"), holder] },
    ],
  });
  const roles = data ? { operator: data[0], approver: data[1], agent: data[2] } : undefined;
  return { roles, error };
}

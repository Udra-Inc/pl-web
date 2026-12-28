import { hexToString, zeroAddress, type Address } from "viem";

// Engine ids below (roles, bucket ids, pause scopes) are readable bytes32 strings: encode them with `roleId`.

/** Roles that propose payments through the PaymentModule and have limits + a bucket (D41, D55). */
export const PAYING_ROLES = ["OPERATOR", "AGENT"] as const;
/** The bucket every payment draws from, owners included (`InitiatorRoles.GLOBAL_BUCKET`). */
export const GLOBAL_BUCKET = "GLOBAL";
/** Pause scopes the engine checks: everything, or one role (`PolicyEngineDecision` step 2). */
export const PAUSE_SCOPES = ["PAUSE_ALL", ...PAYING_ROLES] as const;

/** `PriceStatus` in `Types.sol`, by enum index. Append-only there (D38), so append-only here. */
export const PRICE_STATUS = ["OK", "STALE", "INVALID", "UNSUPPORTED", "DEVIATED"] as const;

export function priceStatusLabel(status: number): string {
  return PRICE_STATUS[status] ?? `UNKNOWN (${status})`;
}

/** CCIP chain selectors used by the hub (`DeployHub.s.sol`). */
export const HUB_SELECTOR = 16015286601757825753n; // Sepolia, also on the local deploy
export const SPOKE_SELECTOR = 10344971235874465080n; // Base Sepolia
export const CHAIN_SELECTORS: Record<string, string> = {
  [HUB_SELECTOR.toString()]: "Sepolia",
  [SPOKE_SELECTOR.toString()]: "Base Sepolia",
};

export function chainName(selector: bigint): string {
  return CHAIN_SELECTORS[selector.toString()] ?? `chain ${selector}`;
}

/** Native ETH is priced as `address(0)` (D40). */
export const NATIVE_ETH: Address = zeroAddress;

/** `Decision` in Types.sol, by enum index (D39: most severe wins). */
export const DECISIONS = ["ALLOW", "NEEDS_APPROVAL", "DENY"] as const;

export function decisionLabel(decision: number): string {
  return DECISIONS[decision] ?? `UNKNOWN (${decision})`;
}

/** Engine reason codes are readable bytes32 strings (`Reasons.sol`), e.g. "OVER_TIER2". */
export function reasonLabel(reason: `0x${string}`): string {
  const NUL = /\u0000+$/;
  return hexToString(reason).replace(NUL, "") || "—";
}

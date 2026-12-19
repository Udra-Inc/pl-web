// COPY of pl-backend `src/eip712/decision.ts` (B3, D71): the Escrow's EIP-712 Decision. Change both copies together.
// Both repos test them against the same vectors read from the deployed Escrow (`decision.test.ts` here), so a drift in
// either copy fails that repo's CI (the D67 pattern).
import { encodeAbiParameters, hashTypedData, keccak256, type Address, type Hex } from "viem";

/** `IEscrow.DecisionAction`, in contract order. */
export const DECISION_ACTIONS = ["CLEAR", "REJECT", "ASSIGN"] as const;
export type DecisionAction = (typeof DECISION_ACTIONS)[number];

export type Decision = {
  entryId: bigint;
  action: DecisionAction;
  detail: Hex; // CLEAR: zero · REJECT: the reason (bytes32 text) · ASSIGN: assignDetail(invoiceId, payer)
  checker: Address;
  nonce: bigint; // any unused number of the checker's (unordered nonces)
  deadline: bigint; // [seconds]
};

/** The Escrow's EIP-712 domain (`EIP712("TreasuryPolicy", "1")`, same name as the PaymentModule's, D61). */
export function escrowDomain(escrow: Address, chainId: number) {
  return { name: "TreasuryPolicy", version: "1", chainId, verifyingContract: escrow } as const;
}

export const DECISION_TYPES = {
  Decision: [
    { name: "entryId", type: "uint256" },
    { name: "action", type: "uint8" },
    { name: "detail", type: "bytes32" },
    { name: "checker", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint64" },
  ],
} as const;

/** What a wallet signs (`signTypedData`) and what signature recovery checks against. */
export function decisionTypedData(escrow: Address, chainId: number, decision: Decision) {
  return {
    domain: escrowDomain(escrow, chainId),
    types: DECISION_TYPES,
    primaryType: "Decision",
    message: { ...decision, action: DECISION_ACTIONS.indexOf(decision.action) },
  } as const;
}

/** The EIP-712 digest, equal to the Escrow's `decisionDigest(decision)`: the decision's id in the API. */
export function decisionDigest(escrow: Address, chainId: number, decision: Decision): Hex {
  return hashTypedData(decisionTypedData(escrow, chainId, decision));
}

/** An assignment's `detail`: `keccak256(abi.encode(invoiceId, payer))`, so the checker signs exactly that link. */
export function assignDetail(invoiceId: bigint, payer: Address): Hex {
  return keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "address" }], [invoiceId, payer]));
}

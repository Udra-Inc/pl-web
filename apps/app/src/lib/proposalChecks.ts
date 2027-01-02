import { getAddress, recoverTypedDataAddress, type Address, type Hex } from "viem";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { ccipAdapterAddress, paymentModuleAddress, treasurySafeAddress } from "@tpl/shared/generated";
import { approvalTypedData, type ProposalPackage, type SignedApproval } from "./proposal";

/**
 * Checks the Approve and Execute panels run before asking a wallet for anything (W3a). Web-only on purpose:
 * `proposal.ts` is the copy shared with `pl-backend` and changes only in both repos together (D67).
 */

/** The contracts a package must be made for: ours, never the ones it names itself. */
export const TRUSTED = {
  module: paymentModuleAddress[HUB_CHAIN_ID],
  chainId: HUB_CHAIN_ID,
  safe: treasurySafeAddress[HUB_CHAIN_ID],
  adapter: ccipAdapterAddress[HUB_CHAIN_ID],
};

/** PaymentModule `ProposalStatus` (NONE, OPEN, EXECUTED, CANCELLED). */
export const PROPOSAL_STATUS = { NONE: 0, OPEN: 1, EXECUTED: 2, CANCELLED: 3 } as const;

export type StoredRecord = { intentHash: Hex; status: number; deadline: bigint };

/**
 * Why a proposal can't be approved or executed now, from the module's own record. Empty = go ahead.
 * `now` in seconds (the chain's clock; the module checks `deadline > block.timestamp`).
 */
export function chainProblems(stored: StoredRecord, pkg: ProposalPackage, now: bigint): string[] {
  const problems: string[] = [];
  if (stored.status === PROPOSAL_STATUS.NONE) problems.push("The proposal isn't on-chain");
  else if (stored.status === PROPOSAL_STATUS.EXECUTED) problems.push("The proposal was already executed: nothing to do");
  else if (stored.status === PROPOSAL_STATUS.CANCELLED) problems.push("The proposal was cancelled");
  else if (stored.status !== PROPOSAL_STATUS.OPEN) problems.push(`Unknown proposal status ${stored.status}`);
  if (stored.status !== PROPOSAL_STATUS.NONE && stored.intentHash !== pkg.proposal.intentHash) problems.push("The stored proposal is for different calls");
  if (stored.status === PROPOSAL_STATUS.OPEN && stored.deadline <= now) problems.push("The proposal has expired: propose it again");
  return problems;
}

/**
 * Approvals whose signature doesn't recover to the approver they name (edited after signing, or signed by someone
 * else). The module would revert with `InvalidSignature` and the sender would pay gas for nothing.
 */
export async function badSigners(module: Address, chainId: number, approvals: SignedApproval[]): Promise<Address[]> {
  const bad: Address[] = [];
  for (const { approval, signature } of approvals) {
    try {
      const signer = await recoverTypedDataAddress({ ...approvalTypedData(module, chainId, approval), signature });
      if (signer !== getAddress(approval.approver)) bad.push(approval.approver);
    } catch {
      bad.push(approval.approver); // malformed signature
    }
  }
  return bad;
}

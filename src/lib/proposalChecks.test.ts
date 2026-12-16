import { privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vitest";
import { approvalTypedData, proposalPackage, transferCall, type Approval, type Proposal, type SignedApproval } from "./proposal";
import { badSigners, chainProblems, PROPOSAL_STATUS } from "./proposalChecks";

const MODULE = "0x9A676e781A523b5d0C0e43731313A708CB607508";
const CHAIN = 31337;
const INTENT = "0xfab247b2ff36df50c5155ffe5f49d4ff5897bb73c84e9f6b1474e097ac58175f";
const PROPOSAL: Proposal = {
  intentHash: INTENT,
  role: "0x4f50455241544f52000000000000000000000000000000000000000000000000",
  proposer: "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
  nonce: 42n,
  deadline: 2_000n,
};
const PKG = proposalPackage(MODULE, CHAIN, [transferCall("0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", 1n)], PROPOSAL);

// Anvil's well-known test keys (accounts 6 and 7): never funded on a real network.
const alice = privateKeyToAccount("0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e");
const bob = privateKeyToAccount("0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356");

async function signed(by: typeof alice, approver = by.address, nonce = 1n): Promise<SignedApproval> {
  const approval: Approval = { proposalId: PKG.proposalId, intentHash: INTENT, approver, nonce, deadline: 2_000n };
  return { approval, signature: await by.signTypedData(approvalTypedData(MODULE, CHAIN, approval)) };
}

describe("chainProblems", () => {
  const record = (status: number, deadline = 2_000n, intentHash: `0x${string}` = INTENT) => ({ status, deadline, intentHash });

  it("an OPEN proposal with the same intent, before its deadline, has no problems", () => {
    expect(chainProblems(record(PROPOSAL_STATUS.OPEN), PKG, 1_999n)).toEqual([]);
  });

  it("names why it can't go ahead: executed, cancelled, not on-chain, other calls", () => {
    expect(chainProblems(record(PROPOSAL_STATUS.EXECUTED), PKG, 0n)).toEqual(["The proposal was already executed: nothing to do"]);
    expect(chainProblems(record(PROPOSAL_STATUS.CANCELLED), PKG, 0n)).toEqual(["The proposal was cancelled"]);
    expect(chainProblems(record(PROPOSAL_STATUS.NONE, 0n, `0x${"0".repeat(64)}`), PKG, 0n)).toEqual(["The proposal isn't on-chain"]);
    expect(chainProblems(record(PROPOSAL_STATUS.OPEN, 2_000n, `0x${"1".repeat(64)}`), PKG, 0n)).toEqual(["The stored proposal is for different calls"]);
  });

  it("boundary on the deadline: one second before is fine, exactly at it has expired (module: deadline > now)", () => {
    expect(chainProblems(record(PROPOSAL_STATUS.OPEN), PKG, 1_999n)).toEqual([]);
    expect(chainProblems(record(PROPOSAL_STATUS.OPEN), PKG, 2_000n)).toEqual(["The proposal has expired: propose it again"]);
  });
});

describe("badSigners", () => {
  it("accepts approvals signed by the approver they name", async () => {
    expect(await badSigners(MODULE, CHAIN, [await signed(alice), await signed(bob)])).toEqual([]);
  });

  it("flags an approval edited after signing (the Sepolia run's nonce edit) and one signed by someone else", async () => {
    const edited = await signed(alice);
    edited.approval = { ...edited.approval, nonce: 1n + edited.approval.nonce };
    const forged = await signed(bob, alice.address);
    const broken: SignedApproval = { ...(await signed(bob)), signature: "0x1234" };
    expect(await badSigners(MODULE, CHAIN, [edited, forged, broken])).toEqual([alice.address, alice.address, bob.address]);
  });
});

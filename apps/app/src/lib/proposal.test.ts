import { hashTypedData, toFunctionSelector, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import {
  approvalPackage,
  approvalTypedData,
  checkProposalPackage,
  describeCall,
  describePayments,
  intentHash,
  MAX_PROPOSAL_TTL_SECONDS,
  PROPOSAL_LIFETIME_SECONDS,
  parseApprovalList,
  parseApprovalPackage,
  parseProposalPackage,
  payoutCalls,
  proposalId,
  proposalPackage,
  sortApprovals,
  toJson,
  transferCall,
  type Approval,
  type Call,
  type Payout,
  type Proposal,
  type SignedApproval,
} from "./proposal";

// Vectors recorded from the deployed PaymentModule's own view functions (local Anvil deploy of tpl-contracts
// main 848dc0f, chain 31337): intentHash(calls), proposalId(proposal), approvalDigest(approval). If these drift,
// the app would ask people to sign something the contract won't accept.
const CHAIN = 31337;
const MODULE = "0x9A676e781A523b5d0C0e43731313A708CB607508";
const SAFE = "0x2fF182FB05b07a779665712Cec6AD55c073B47B9";
const CALLS: Call[] = [
  {
    target: "0x1111111111111111111111111111111111111111",
    value: 0n,
    data: "0xa9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000000f4240",
    operation: 0,
  },
];
const CONTRACT_INTENT_HASH = "0xfab247b2ff36df50c5155ffe5f49d4ff5897bb73c84e9f6b1474e097ac58175f";
const CONTRACT_PROPOSAL_ID = "0x54c22f54e87f263f56a40b54a9111a1086d9eb40705f3503773a5653fc4fe0b5";
const CONTRACT_APPROVAL_DIGEST = "0xd5e14c88dfa0b129089ab0a4fc1614e661f28d1da99f93711b1c325ded526019";

const PROPOSAL: Proposal = {
  intentHash: CONTRACT_INTENT_HASH,
  role: "0x4f50455241544f52000000000000000000000000000000000000000000000000",
  proposer: "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
  nonce: 42n,
  deadline: 2_000_000_000n,
};
const APPROVAL: Approval = {
  proposalId: CONTRACT_PROPOSAL_ID,
  intentHash: CONTRACT_INTENT_HASH,
  approver: "0x976EA74026E726554dB657fA54763abd0C3a0aa9",
  nonce: 7n,
  deadline: 2_000_000_000n,
};

describe("hashes match the PaymentModule", () => {
  it("intentHash", () => {
    expect(intentHash(SAFE, CHAIN, CALLS)).toBe(CONTRACT_INTENT_HASH);
  });
  it("proposalId (EIP-712 Proposal digest)", () => {
    expect(proposalId(MODULE, CHAIN, PROPOSAL)).toBe(CONTRACT_PROPOSAL_ID);
  });
  it("approval digest (EIP-712 Approval)", () => {
    expect(hashTypedData(approvalTypedData(MODULE, CHAIN, APPROVAL))).toBe(CONTRACT_APPROVAL_DIGEST);
  });
});

describe("transferCall / describeCall", () => {
  const TOKEN = "0x1111111111111111111111111111111111111111";
  const TO = "0x2222222222222222222222222222222222222222";
  const ONE_USDC = 1_000_000n;

  it("an ERC-20 payment is transfer(to, amount) on the token, value 0", () => {
    const call = transferCall(TOKEN, TO, ONE_USDC);
    expect(call).toEqual(CALLS[0]);
    expect(describeCall(call)).toEqual({ kind: "erc20", token: TOKEN, to: TO, amount: ONE_USDC });
  });

  it("native ETH is a plain value transfer to the payee", () => {
    const call = transferCall("0x0000000000000000000000000000000000000000", TO, 5n);
    expect(call).toEqual({ target: TO, value: 5n, data: "0x", operation: 0 });
    expect(describeCall(call)).toEqual({ kind: "eth", to: TO, amount: 5n });
  });

  it("anything else is 'unknown': approve, value + data, delegatecall", () => {
    const approveData: Hex =
      "0x095ea7b3000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000000f4240";
    expect(describeCall({ ...CALLS[0], data: approveData }).kind).toBe("unknown");
    expect(describeCall({ ...CALLS[0], value: 1n }).kind).toBe("unknown");
    expect(describeCall({ ...CALLS[0], operation: 1 }).kind).toBe("unknown");
  });
});

describe("checkProposalPackage (what the approver screen relies on)", () => {
  const trusted = { module: MODULE, chainId: CHAIN, safe: SAFE } as const;
  const honest = proposalPackage(MODULE, CHAIN, CALLS, PROPOSAL);

  it("accepts an honest package", () => {
    expect(checkProposalPackage(honest, trusted)).toEqual([]);
  });

  it("rejects swapped calls (the hashes in the wallet would still look fine)", () => {
    const swapped = { ...honest, calls: [transferCall(CALLS[0].target, "0x3333333333333333333333333333333333333333", 1n)] };
    expect(checkProposalPackage(swapped, trusted)).toContain("The calls don't match the proposal's intent hash");
  });

  it("rejects another module or chain, and a proposal id that doesn't match", () => {
    expect(checkProposalPackage({ ...honest, module: SAFE }, trusted)).toContain(`Unknown PaymentModule ${SAFE}`);
    expect(checkProposalPackage({ ...honest, chainId: 1 }, trusted)).toContain("Wrong chain: 1");
    expect(checkProposalPackage({ ...honest, proposalId: CONTRACT_INTENT_HASH }, trusted)).toContain(
      "The proposal id doesn't match the proposal",
    );
  });
});

describe("packages (copy/paste)", () => {
  it("a proposal package survives JSON, bigints included", () => {
    const pkg = proposalPackage(MODULE, CHAIN, CALLS, PROPOSAL);
    expect(parseProposalPackage(toJson(pkg))).toEqual(pkg);
  });

  it("an approval package survives JSON", () => {
    const pkg = approvalPackage({ approval: APPROVAL, signature: "0xabcd" });
    expect(parseApprovalPackage(toJson(pkg))).toEqual({
      ...pkg,
      signed: { ...pkg.signed, approval: { ...APPROVAL, approver: APPROVAL.approver } },
    });
  });

  it("rejects the wrong kind, bad JSON and bad fields with a readable message", () => {
    const approvalJson = toJson(approvalPackage({ approval: APPROVAL, signature: "0xabcd" }));
    expect(() => parseProposalPackage(approvalJson)).toThrow("This is not a proposal package");
    expect(() => parseProposalPackage("{")).toThrow("Not valid JSON");
    const bad = JSON.parse(toJson(proposalPackage(MODULE, CHAIN, CALLS, PROPOSAL)));
    bad.proposal.nonce = "-1";
    expect(() => parseProposalPackage(JSON.stringify(bad))).toThrow("proposal.nonce is not a whole number");
  });
});

describe("sortApprovals", () => {
  const signed = (approver: `0x${string}`): SignedApproval => ({ approval: { ...APPROVAL, approver }, signature: "0x" });
  const LOW = "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955";
  const HIGH = "0xa0Ee7A142d267C1f36714E4a8F75612F20a79720";

  it("orders by address as a number, not by letter case", () => {
    expect(sortApprovals([signed(HIGH), signed(LOW)]).map((s) => s.approval.approver)).toEqual([LOW, HIGH]);
  });

  it("rejects two approvals from the same approver", () => {
    expect(() => sortApprovals([signed(LOW), signed(LOW)])).toThrow(`Two approvals from ${LOW}`);
  });
});

describe("parseApprovalList", () => {
  const one = toJson(approvalPackage({ approval: APPROVAL, signature: "0xabcd" }));
  const two = toJson(approvalPackage({ approval: { ...APPROVAL, nonce: 8n }, signature: "0xef01" }));

  it("reads packages separated by a blank line, or a JSON array", () => {
    expect(parseApprovalList(`${one}\n\n${two}`)).toHaveLength(2);
    expect(parseApprovalList(`[${one}, ${two}]`)).toHaveLength(2);
  });

  it("an empty box is no approvals; a broken package names the problem", () => {
    expect(parseApprovalList("  ")).toEqual([]);
    expect(() => parseApprovalList(`${one}\n\n{"kind":"tpl-approval"}`)).toThrow("Unsupported package version");
  });
});

describe("proposal lifetime", () => {
  it("stays under the module's MAX_PROPOSAL_TTL (24 h), else propose reverts with InvalidDeadline", () => {
    expect(MAX_PROPOSAL_TTL_SECONDS).toBe(86_400n);
    expect(PROPOSAL_LIFETIME_SECONDS).toBeLessThan(MAX_PROPOSAL_TTL_SECONDS);
  });
});

describe("payouts to another chain (W11c)", () => {
  const ADAPTER = "0x70e0bA845a1A0F2DA3359C97E0285013525FFC49";
  const OTHER = "0x3333333333333333333333333333333333333333";
  const PAYOUT: Payout = {
    chainSelector: 10344971235874465080n,
    payee: "0x2222222222222222222222222222222222222222",
    token: "0x1111111111111111111111111111111111111111",
    amount: 1_000_000n,
    maxFee: 500n,
  };
  const calls = payoutCalls(ADAPTER, PAYOUT);
  const [approve, send] = calls as [Call, Call];

  it("is approve + sendPayout, read back as one payment with its fee", () => {
    expect(approve).toMatchObject({ target: PAYOUT.token, value: 0n, operation: 0 });
    expect(send).toMatchObject({ target: ADAPTER, value: 500n, operation: 0 });
    expect(send.data.slice(0, 10)).toBe(toFunctionSelector("sendPayout(uint64,address,address,uint256)"));
    expect(describePayments(calls)).toEqual([{ kind: "payout", adapter: ADAPTER, ...PAYOUT }]);
    expect(describePayments([transferCall(PAYOUT.token, OTHER, 1n), ...calls]).map((p) => p.kind)).toEqual(["erc20", "payout"]);
  });

  it("only a matching pair counts: another spender, amount or token, a lone half, or a gap is unknown", () => {
    const wrong: Call[][] = [
      [payoutCalls(OTHER, PAYOUT)[0]!, send], // approves someone else
      [payoutCalls(ADAPTER, { ...PAYOUT, amount: 2n ** 256n - 1n })[0]!, send], // approves more than it sends
      [payoutCalls(ADAPTER, { ...PAYOUT, token: OTHER })[0]!, send], // approves another token
      [approve],
      [send],
      [send, approve],
      [approve, transferCall(PAYOUT.token, OTHER, 1n), send],
      [approve, { ...send, operation: 1 }],
      [{ ...approve, value: 1n }, send],
    ];
    for (const list of wrong) expect(describePayments(list).some((p) => p.kind === "unknown")).toBe(true);
  });

  it("a package with a payout passes for our adapter only", () => {
    const pkg = proposalPackage(MODULE, CHAIN, calls, { ...PROPOSAL, intentHash: intentHash(SAFE, CHAIN, calls) });
    const trusted = { module: MODULE, chainId: CHAIN, safe: SAFE } as const;
    expect(checkProposalPackage(pkg, { ...trusted, adapter: ADAPTER })).toEqual([]);
    expect(checkProposalPackage(pkg, { ...trusted, adapter: OTHER })).toEqual([`Unknown CCIP adapter ${ADAPTER}`]);
    expect(checkProposalPackage(pkg, trusted)).toEqual([]); // the API: shape only
    expect(parseProposalPackage(toJson(pkg))).toEqual(pkg);
  });
});

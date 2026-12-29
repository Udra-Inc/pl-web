import {
  decodeFunctionData,
  encodeAbiParameters,
  encodeFunctionData,
  erc20Abi,
  getAddress,
  hashTypedData,
  isAddress,
  isHex,
  keccak256,
  type Address,
  type Hex,
} from "viem";

/** `Call` in Types.sol. `operation` 0 = CALL (the guard denies DELEGATECALL, C14). */
export type Call = { target: Address; value: bigint; data: Hex; operation: number };

/** `IPaymentModule.Proposal`: what the proposer signs (EIP-712). */
export type Proposal = { intentHash: Hex; role: Hex; proposer: Address; nonce: bigint; deadline: bigint };

/** `IPaymentModule.Approval`: what each approver signs (EIP-712), for one proposal. */
export type Approval = { proposalId: Hex; intentHash: Hex; approver: Address; nonce: bigint; deadline: bigint };

export type SignedApproval = { approval: Approval; signature: Hex };

const CALL_OPERATION = 0;

/** `PaymentModule.MAX_PROPOSAL_TTL`: a proposal's deadline may be at most this far ahead (C39). */
export const MAX_PROPOSAL_TTL_SECONDS = 24n * 60n * 60n;
/** What the app asks for: under the maximum, leaving an hour for the propose transaction to land. */
export const PROPOSAL_LIFETIME_SECONDS = 23n * 60n * 60n;
const NATIVE = "0x0000000000000000000000000000000000000000";

/** A payment of `amount` (smallest unit) of `token` to `to`: native ETH is a plain value transfer, else ERC-20 `transfer`. */
export function transferCall(token: Address, to: Address, amount: bigint): Call {
  if (token === NATIVE) return { target: to, value: amount, data: "0x", operation: CALL_OPERATION };
  const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, amount] });
  return { target: token, value: 0n, data, operation: CALL_OPERATION };
}

export type DescribedCall =
  | { kind: "eth"; to: Address; amount: bigint }
  | { kind: "erc20"; token: Address; to: Address; amount: bigint }
  | { kind: "unknown"; call: Call };

/** What a call does, for people to check before they sign. Anything but a plain payment is "unknown". */
export function describeCall(call: Call): DescribedCall {
  if (call.operation !== CALL_OPERATION) return { kind: "unknown", call };
  if (call.data === "0x") return { kind: "eth", to: call.target, amount: call.value };
  if (call.value !== 0n) return { kind: "unknown", call };
  try {
    const decoded = decodeFunctionData({ abi: erc20Abi, data: call.data });
    if (decoded.functionName !== "transfer") return { kind: "unknown", call };
    const [to, amount] = decoded.args;
    return { kind: "erc20", token: call.target, to, amount };
  } catch {
    return { kind: "unknown", call };
  }
}

// ---------- payouts to another chain (W11c): two linked calls ----------

const SEND_PAYOUT_ABI = [
  {
    type: "function",
    name: "sendPayout",
    stateMutability: "payable",
    inputs: [
      { name: "chainSelector", type: "uint64" },
      { name: "payee", type: "address" },
      { name: "token", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "messageId", type: "bytes32" }],
  },
] as const;

export type Payout = { chainSelector: bigint; payee: Address; token: Address; amount: bigint; maxFee: bigint };

/**
 * A payment to a payee on another chain (C52): the Safe lets our CCIP adapter take exactly `amount`, then the adapter
 * sends it. `maxFee` is the ETH sent along for CCIP; the adapter returns what the fee didn't use to the Safe.
 */
export function payoutCalls(adapter: Address, payout: Payout): Call[] {
  const { chainSelector, payee, token, amount, maxFee } = payout;
  return [
    {
      target: token,
      value: 0n,
      data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [adapter, amount] }),
      operation: CALL_OPERATION,
    },
    {
      target: adapter,
      value: maxFee,
      data: encodeFunctionData({ abi: SEND_PAYOUT_ABI, functionName: "sendPayout", args: [chainSelector, payee, token, amount] }),
      operation: CALL_OPERATION,
    },
  ];
}

export type DescribedPayment = DescribedCall | ({ kind: "payout"; adapter: Address } & Payout);

/**
 * What the calls do together. An `approve` is only fine as the first half of a payout: directly followed by
 * `sendPayout` on the very contract it approves, for the same token and the same amount. Any other approve, and any
 * `sendPayout` without its approve, stays "unknown".
 */
export function describePayments(calls: readonly Call[]): DescribedPayment[] {
  const described: DescribedPayment[] = [];
  for (let i = 0; i < calls.length; i++) {
    const payout = i + 1 < calls.length ? describePayout(calls[i]!, calls[i + 1]!) : null;
    if (payout) {
      described.push(payout);
      i++; // both calls are this one payment
    } else {
      described.push(describeCall(calls[i]!));
    }
  }
  return described;
}

function describePayout(approve: Call, send: Call): DescribedPayment | null {
  if (approve.operation !== CALL_OPERATION || send.operation !== CALL_OPERATION || approve.value !== 0n) return null;
  try {
    const allowed = decodeFunctionData({ abi: erc20Abi, data: approve.data });
    const sent = decodeFunctionData({ abi: SEND_PAYOUT_ABI, data: send.data });
    if (allowed.functionName !== "approve") return null;
    const [spender, allowance] = allowed.args;
    const [chainSelector, payee, token, amount] = sent.args;
    const linked =
      getAddress(spender) === getAddress(send.target) && getAddress(token) === getAddress(approve.target) && allowance === amount;
    return linked ? { kind: "payout", adapter: getAddress(send.target), chainSelector, payee, token, amount, maxFee: send.value } : null;
  } catch {
    return null;
  }
}

const CALLS_ABI = [
  {
    type: "tuple[]",
    components: [
      { name: "target", type: "address" },
      { name: "value", type: "uint256" },
      { name: "data", type: "bytes" },
      { name: "operation", type: "uint8" },
    ],
  },
] as const;

/** `PaymentModule.intentHash`: keccak256(abi.encode(safe, chainId, keccak256(abi.encode(calls)))). */
export function intentHash(safe: Address, chainId: number, calls: readonly Call[]): Hex {
  const callsHash = keccak256(encodeAbiParameters(CALLS_ABI, [calls]));
  return keccak256(
    encodeAbiParameters([{ type: "address" }, { type: "uint256" }, { type: "bytes32" }], [safe, BigInt(chainId), callsHash]),
  );
}

// ---------- EIP-712 (PaymentModule: EIP712("TreasuryPolicy", "1")) ----------

export function moduleDomain(module: Address, chainId: number) {
  return { name: "TreasuryPolicy", version: "1", chainId, verifyingContract: module } as const;
}

export const PROPOSAL_TYPES = {
  Proposal: [
    { name: "intentHash", type: "bytes32" },
    { name: "role", type: "bytes32" },
    { name: "proposer", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint64" },
  ],
} as const;

export const APPROVAL_TYPES = {
  Approval: [
    { name: "proposalId", type: "bytes32" },
    { name: "intentHash", type: "bytes32" },
    { name: "approver", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint64" },
  ],
} as const;

export function proposalTypedData(module: Address, chainId: number, proposal: Proposal) {
  return { domain: moduleDomain(module, chainId), types: PROPOSAL_TYPES, primaryType: "Proposal", message: proposal } as const;
}

export function approvalTypedData(module: Address, chainId: number, approval: Approval) {
  return { domain: moduleDomain(module, chainId), types: APPROVAL_TYPES, primaryType: "Approval", message: approval } as const;
}

/** `PaymentModule.proposalId`: the proposal's EIP-712 digest. */
export function proposalId(module: Address, chainId: number, proposal: Proposal): Hex {
  return hashTypedData(proposalTypedData(module, chainId, proposal));
}

/** A fresh unordered nonce (the module accepts any unused uint256 per signer, C39). */
export function randomNonce(): bigint {
  const NONCE_BYTES = 32;
  const bytes = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  return BigInt(`0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`);
}

/** Approvals must reach `execute` sorted by approver address, ascending, without duplicates (`ApproversNotSorted`). */
export function sortApprovals(approvals: readonly SignedApproval[]): SignedApproval[] {
  const sorted = [...approvals].sort((a, b) => compareAddress(a.approval.approver, b.approval.approver));
  for (let i = 1; i < sorted.length; i++) {
    if (compareAddress(sorted[i - 1].approval.approver, sorted[i].approval.approver) === 0) {
      throw new Error(`Two approvals from ${sorted[i].approval.approver}: keep one`);
    }
  }
  return sorted;
}

function compareAddress(a: Address, b: Address): number {
  const x = BigInt(a);
  const y = BigInt(b);
  if (x === y) return 0;
  return x < y ? -1 : 1;
}

// ---------- copy/paste packages (W3: no backend yet; B1 replaces the pasting) ----------

const PACKAGE_VERSION = 1;

/** What the proposer hands to approvers: everything needed to check and sign, and later to execute. */
export type ProposalPackage = {
  kind: "tpl-proposal";
  version: number;
  chainId: number;
  module: Address;
  proposalId: Hex;
  calls: Call[];
  proposal: Proposal;
};

/** What an approver hands back. */
export type ApprovalPackage = { kind: "tpl-approval"; version: number; signed: SignedApproval };

/** JSON with bigints as decimal strings. */
export function toJson(value: unknown): string {
  return JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v), 2);
}

export function parseProposalPackage(text: string): ProposalPackage {
  const raw = parseObject(text);
  expect(raw.kind === "tpl-proposal", "This is not a proposal package");
  expect(raw.version === PACKAGE_VERSION, `Unsupported package version ${String(raw.version)}`);
  const calls = asArray(raw.calls, "calls").map((c, i) => asCall(c, `calls[${i}]`));
  expect(calls.length > 0, "The package has no calls");
  const p = asObject(raw.proposal, "proposal");
  return {
    kind: "tpl-proposal",
    version: PACKAGE_VERSION,
    chainId: asSafeInteger(raw.chainId, "chainId"),
    module: asAddress(raw.module, "module"),
    proposalId: asBytes32(raw.proposalId, "proposalId"),
    calls,
    proposal: {
      intentHash: asBytes32(p.intentHash, "proposal.intentHash"),
      role: asBytes32(p.role, "proposal.role"),
      proposer: asAddress(p.proposer, "proposal.proposer"),
      nonce: asBigInt(p.nonce, "proposal.nonce"),
      deadline: asBigInt(p.deadline, "proposal.deadline"),
    },
  };
}

export function parseApprovalPackage(text: string): ApprovalPackage {
  const raw = parseObject(text);
  expect(raw.kind === "tpl-approval", "This is not an approval package");
  expect(raw.version === PACKAGE_VERSION, `Unsupported package version ${String(raw.version)}`);
  const signed = asObject(raw.signed, "signed");
  const a = asObject(signed.approval, "signed.approval");
  const signature = signed.signature;
  expect(typeof signature === "string" && isHex(signature), "signed.signature is not hex");
  return {
    kind: "tpl-approval",
    version: PACKAGE_VERSION,
    signed: {
      signature: signature as Hex,
      approval: {
        proposalId: asBytes32(a.proposalId, "approval.proposalId"),
        intentHash: asBytes32(a.intentHash, "approval.intentHash"),
        approver: asAddress(a.approver, "approval.approver"),
        nonce: asBigInt(a.nonce, "approval.nonce"),
        deadline: asBigInt(a.deadline, "approval.deadline"),
      },
    },
  };
}

export function proposalPackage(module: Address, chainId: number, calls: Call[], proposal: Proposal): ProposalPackage {
  return {
    kind: "tpl-proposal",
    version: PACKAGE_VERSION,
    chainId,
    module,
    proposalId: proposalId(module, chainId, proposal),
    calls,
    proposal,
  };
}

export function approvalPackage(signed: SignedApproval): ApprovalPackage {
  return { kind: "tpl-approval", version: PACKAGE_VERSION, signed };
}

/**
 * Checks a pasted proposal package against what this app trusts (its own module, chain and Safe), not against the
 * package itself: the wallet shows approvers only hashes, so this is where they learn what they sign. Returns the
 * problems found; empty means the package is internally consistent. The chain check (stored proposal) is separate.
 * `adapter`: our CCIP adapter, for payouts to other chains. The web app always passes it. The API doesn't know it and
 * may leave it out: it only stores packages the module already accepted on-chain, and the app checks them again.
 */
export function checkProposalPackage(
  pkg: ProposalPackage,
  trusted: { module: Address; chainId: number; safe: Address; adapter?: Address },
): string[] {
  const problems: string[] = [];
  if (pkg.chainId !== trusted.chainId) problems.push(`Wrong chain: ${pkg.chainId}`);
  if (getAddress(pkg.module) !== getAddress(trusted.module)) problems.push(`Unknown PaymentModule ${pkg.module}`);
  const expectedIntent = intentHash(trusted.safe, trusted.chainId, pkg.calls);
  if (pkg.proposal.intentHash !== expectedIntent) problems.push("The calls don't match the proposal's intent hash");
  if (proposalId(trusted.module, trusted.chainId, pkg.proposal) !== pkg.proposalId) {
    problems.push("The proposal id doesn't match the proposal");
  }
  const payments = describePayments(pkg.calls);
  if (payments.some((p) => p.kind === "unknown")) problems.push("A call is not a plain payment");
  for (const p of payments) {
    if (p.kind === "payout" && trusted.adapter && p.adapter !== getAddress(trusted.adapter)) problems.push(`Unknown CCIP adapter ${p.adapter}`);
  }
  return problems;
}

// ---------- parsing helpers ----------

type Obj = Record<string, unknown>;

function expect(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function parseObject(text: string): Obj {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("Not valid JSON");
  }
  return asObject(value, "package");
}

function asObject(v: unknown, name: string): Obj {
  expect(typeof v === "object" && v !== null && !Array.isArray(v), `${name} is not an object`);
  return v as Obj;
}

function asArray(v: unknown, name: string): unknown[] {
  expect(Array.isArray(v), `${name} is not a list`);
  return v as unknown[];
}

function asAddress(v: unknown, name: string): Address {
  expect(typeof v === "string" && isAddress(v), `${name} is not an address`);
  return getAddress(v as string);
}

function asBytes32(v: unknown, name: string): Hex {
  const BYTES32_HEX_LENGTH = 66; // "0x" + 64 hex digits
  expect(typeof v === "string" && isHex(v) && v.length === BYTES32_HEX_LENGTH, `${name} is not 32 bytes`);
  return (v as string).toLowerCase() as Hex;
}

function asBigInt(v: unknown, name: string): bigint {
  expect(typeof v === "string" && /^\d+$/.test(v), `${name} is not a whole number`);
  return BigInt(v as string);
}

function asSafeInteger(v: unknown, name: string): number {
  expect(typeof v === "number" && Number.isSafeInteger(v), `${name} is not an integer`);
  return v as number;
}

function asCall(v: unknown, name: string): Call {
  const c = asObject(v, name);
  expect(typeof c.data === "string" && isHex(c.data), `${name}.data is not hex`);
  const operation = asSafeInteger(c.operation, `${name}.operation`);
  return {
    target: asAddress(c.target, `${name}.target`),
    value: asBigInt(c.value, `${name}.value`),
    data: (c.data as string).toLowerCase() as Hex,
    operation,
  };
}

/**
 * Several approval packages pasted into one box: a JSON array, or objects separated by blank lines. Each is parsed
 * and validated like a single package.
 */
export function parseApprovalList(text: string): ApprovalPackage[] {
  const trimmed = text.trim();
  if (trimmed === "") return [];
  if (trimmed.startsWith("[")) {
    let items: unknown;
    try {
      items = JSON.parse(trimmed);
    } catch {
      throw new Error("Not valid JSON");
    }
    return asArray(items, "approvals").map((item) => parseApprovalPackage(JSON.stringify(item)));
  }
  return trimmed.split(/\n\s*\n/).map((chunk) => parseApprovalPackage(chunk));
}

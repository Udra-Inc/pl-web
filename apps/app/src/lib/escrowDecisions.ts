import { getAddress, isAddress, isHex, recoverTypedDataAddress, stringToHex, zeroAddress, zeroHash, type Address, type Hex } from "viem";
import { ENTRY_STATES, reasonText, type Entry } from "@tpl/shared/invoices";
import { HUB_SELECTOR } from "@tpl/shared/policy";
import { assignDetail, DECISION_ACTIONS, decisionTypedData, type Decision, type DecisionAction } from "./decision";

/**
 * Escrow decisions in the internal app (W9, maker-checker D57): one APPROVER (the checker) signs a decision about a
 * FLAGGED or AWAITING_VERDICT payment and shares it through the API (B3); another (the maker) checks it here and
 * submits it to the Escrow. The API is untrusted: every rule below runs again in the maker's browser, and the Escrow
 * checks them all once more.
 */

type EntryState = (typeof ENTRY_STATES)[number];

/** Gas for `refundCrossChain`: the estimate plus half. Sepolia charges temporary storage first and credits it later. */
const REFUND_GAS_PERCENT = 150n;

export function refundGas(estimate: bigint): bigint {
  return (estimate * REFUND_GAS_PERCENT) / 100n;
}

/** How long a signed decision stays valid. A day: long enough for the second approver, short enough to go stale. */
export const DECISION_LIFETIME_SECONDS = 24n * 60n * 60n;

/** Which entry states each action may move (`Escrow._isAllowed` plus each function's own check). */
export const DECIDABLE_STATES: Record<DecisionAction, readonly EntryState[]> = {
  CLEAR: ["AWAITING_VERDICT", "FLAGGED", "UNMATCHED"],
  REJECT: ["AWAITING_VERDICT", "FLAGGED"], // and the entry has a payer to refund
  ASSIGN: ["UNMATCHED"],
};

/** A reject reason as the Escrow stores it: readable bytes32 text, like its own reasons (`PAYER_NOT_ALLOWED`). */
const REASON_CODE = /^[A-Z0-9_]{1,31}$/;

export function reasonCode(text: string): { ok: true; detail: Hex } | { ok: false; error: string } {
  const code = text.trim();
  if (!REASON_CODE.test(code)) return { ok: false, error: "A reason is 1–31 capital letters, digits or _ (e.g. WRONG_PAYER)." };
  return { ok: true, detail: stringToHex(code, { size: 32 }) };
}

export function stateName(entry: Pick<Entry, "state">): EntryState {
  return ENTRY_STATES[entry.state] ?? "NONE";
}

/** Why the Escrow would refuse this action on this entry now; null if it wouldn't. */
export function entryProblem(action: DecisionAction, entry: Entry): string | null {
  if (entry.frozen) return "The payment is frozen: nothing may move it.";
  const state = stateName(entry);
  if (!DECIDABLE_STATES[action].includes(state)) return `${action} doesn't apply to a payment that is ${state}.`;
  if (action === "REJECT" && entry.payer === zeroAddress) return "The payment has no payer to refund.";
  return null;
}

/** What `detail` must be for the action; null if it fits. */
export function detailProblem(decision: Decision, assignment: Assignment | undefined): string | null {
  switch (decision.action) {
    case "CLEAR":
      if (assignment) return "Only an ASSIGN decision names an invoice and a payer.";
      return decision.detail === zeroHash ? null : "A CLEAR decision has no detail.";
    case "REJECT":
      if (assignment) return "Only an ASSIGN decision names an invoice and a payer.";
      return decision.detail === zeroHash ? "A REJECT decision needs a reason." : null;
    case "ASSIGN":
      if (!assignment || assignment.payer === zeroAddress) return "An ASSIGN decision needs the invoice and the payer.";
      return decision.detail === assignDetail(assignment.invoiceId, assignment.payer) ? null : "The detail doesn't match the invoice and payer.";
  }
}

export type Roles = { approver: boolean; agent: boolean };

/** Who may be a checker or a maker (`Escrow._checkDecision`): an APPROVER, not an AGENT, not the invoice's issuer. */
export function deciderProblems(account: Address, roles: Roles, issuer: Address | undefined): string[] {
  const problems: string[] = [];
  if (!roles.approver) problems.push("This wallet is not an APPROVER member.");
  if (roles.agent) problems.push("AGENT members can't decide on payments.");
  if (issuer && issuer !== zeroAddress && getAddress(issuer) === getAddress(account)) {
    problems.push("The invoice's issuer can't decide on its payments.");
  }
  return problems;
}

export type Assignment = { invoiceId: bigint; payer: Address };
export type DecisionPackage = {
  kind: "tpl-decision";
  version: 1;
  chainId: number;
  escrow: Address;
  signed: { decision: Decision; signature: Hex };
  assignment?: Assignment;
};

export function decisionPackage(escrow: Address, chainId: number, decision: Decision, signature: Hex): DecisionPackage {
  return { kind: "tpl-decision", version: 1, chainId, escrow, signed: { decision, signature } };
}

/** The package as the API takes it (uint256 as decimal strings). */
export function decisionJson(pkg: DecisionPackage): unknown {
  return JSON.parse(JSON.stringify(pkg, (_key, value: unknown) => (typeof value === "bigint" ? value.toString() : value)));
}

const UINT = /^\d{1,78}$/;
const BYTES32_HEX_LENGTH = 66;

/** Reads a package the API sent back; throws if any field is malformed (the API is untrusted). */
export function parseDecisionPackage(value: unknown): DecisionPackage {
  const fail = (what: string): never => {
    throw new Error(`Bad decision package: ${what}`);
  };
  const pkg = (typeof value === "object" && value !== null ? value : fail("not an object")) as Record<string, unknown>;
  if (pkg.kind !== "tpl-decision" || pkg.version !== 1) fail("kind or version");
  if (typeof pkg.chainId !== "number" || typeof pkg.escrow !== "string" || !isAddress(pkg.escrow)) fail("chain or escrow");
  const signed = (pkg.signed ?? fail("signed")) as Record<string, unknown>;
  const raw = (signed.decision ?? fail("decision")) as Record<string, unknown>;
  const uint = (field: unknown, name: string) => (typeof field === "string" && UINT.test(field) ? BigInt(field) : fail(name));
  const bytes32 = (field: unknown, name: string) =>
    typeof field === "string" && isHex(field) && field.length === BYTES32_HEX_LENGTH ? (field.toLowerCase() as Hex) : fail(name);
  if (!DECISION_ACTIONS.includes(raw.action as DecisionAction)) fail("action");
  if (typeof raw.checker !== "string" || !isAddress(raw.checker)) fail("checker");
  if (typeof signed.signature !== "string" || !isHex(signed.signature)) fail("signature");
  const decision: Decision = {
    entryId: uint(raw.entryId, "entryId"),
    action: raw.action as DecisionAction,
    detail: bytes32(raw.detail, "detail"),
    checker: getAddress(raw.checker as string),
    nonce: uint(raw.nonce, "nonce"),
    deadline: uint(raw.deadline, "deadline"),
  };
  const assignmentRaw = pkg.assignment as Record<string, unknown> | undefined;
  const assignment = assignmentRaw
    ? {
        invoiceId: uint(assignmentRaw.invoiceId, "assignment invoiceId"),
        payer: typeof assignmentRaw.payer === "string" && isAddress(assignmentRaw.payer) ? getAddress(assignmentRaw.payer) : fail("assignment payer"),
      }
    : undefined;
  return {
    kind: "tpl-decision",
    version: 1,
    chainId: pkg.chainId as number,
    escrow: getAddress(pkg.escrow as string),
    signed: { decision, signature: signed.signature as Hex },
    ...(assignment && { assignment }),
  };
}

export type MakerContext = {
  escrow: Address;
  chainId: number;
  entry: Entry;
  issuer: Address | undefined;
  maker: Address;
  makerRoles: Roles;
  now: bigint; // the chain's clock
};

/**
 * Everything the maker's browser checks before offering to submit, except the signature (see `signedByChecker`):
 * the package names this escrow and chain, its detail fits, it hasn't expired, the entry still allows it, the checker
 * and the maker are allowed to decide, and they are two different people.
 */
export function makerProblems(pkg: DecisionPackage, context: MakerContext): string[] {
  const { decision } = pkg.signed;
  const problems: string[] = [];
  if (pkg.chainId !== context.chainId || getAddress(pkg.escrow) !== getAddress(context.escrow)) problems.push("The decision is for another escrow or chain.");
  if (decision.entryId !== context.entry.id) problems.push("The decision is for another payment.");
  const detail = detailProblem(decision, pkg.assignment);
  if (detail) problems.push(detail);
  if (context.now > decision.deadline) problems.push("The decision has expired.");
  const entry = entryProblem(decision.action, context.entry);
  if (entry) problems.push(entry);
  if (getAddress(decision.checker) === getAddress(context.maker)) problems.push("You signed this decision: another approver must submit it.");
  if (context.issuer && context.issuer !== zeroAddress && getAddress(decision.checker) === getAddress(context.issuer)) {
    problems.push("The decision was signed by the invoice's issuer.");
  }
  problems.push(...deciderProblems(context.maker, context.makerRoles, context.issuer));
  return problems;
}

/** True when the signature is the named checker's (EIP-712 recovery in the browser, not the API's word for it). */
export async function signedByChecker(pkg: DecisionPackage): Promise<boolean> {
  try {
    const signer = await recoverTypedDataAddress({
      ...decisionTypedData(pkg.escrow, pkg.chainId, pkg.signed.decision),
      signature: pkg.signed.signature,
    });
    return getAddress(signer) === getAddress(pkg.signed.decision.checker);
  } catch {
    return false;
  }
}

/** The decision in plain words, for the maker to read before submitting. */
export function decisionSummary(decision: Decision): string {
  switch (decision.action) {
    case "CLEAR":
      return `Clear payment #${decision.entryId}: the treasury may take the money.`;
    case "REJECT":
      return `Reject payment #${decision.entryId} (${reasonText(decision.detail)}): the payer may take the money back.`;
    case "ASSIGN":
      return `Assign payment #${decision.entryId} to an invoice.`;
  }
}

/** Payments the Safe may take now: CLEARED and not frozen (`settle` fails the whole batch on one bad id). */
export function settleableIds(entries: Entry[]): bigint[] {
  return entries.filter((entry) => stateName(entry) === "CLEARED" && !entry.frozen).map((entry) => entry.id);
}

/** Payments waiting for a person's decision (W9 handles CLEAR and REJECT; assigning unmatched money comes later). */
export function needsDecision(entry: Entry): boolean {
  return ["FLAGGED", "AWAITING_VERDICT"].includes(stateName(entry));
}

/** Rejected money that came over CCIP: the treasury sends it back there (`refundCrossChain`, C54). Not while frozen. */
export function refundableToSpoke(entry: Entry): boolean {
  return stateName(entry) === "REJECTED" && !entry.frozen && entry.sourceChain !== HUB_SELECTOR && entry.payer !== zeroAddress;
}

import { describe, expect, it } from "vitest";
import { abilities, accessFor, pagesFor, roleNames, type MyRoles } from "./access";

const NONE: MyRoles = { operator: false, approver: false, agent: false, clearer: false };
const labels = (roles: MyRoles | undefined) => pagesFor(accessFor(roles)).map((page) => page.label);

describe("accessFor", () => {
  it("offers nothing before the roles are known", () => {
    expect(accessFor(undefined)).toEqual({ member: false, propose: false, approve: false, invoice: false, decide: false });
    expect(labels(undefined)).toEqual(["Dashboard"]);
  });

  it("shows a wallet without a role only the dashboard", () => {
    expect(accessFor(NONE).member).toBe(false);
    expect(labels(NONE)).toEqual(["Dashboard"]);
  });

  it("lets an operator propose and bill, not approve or decide", () => {
    expect(accessFor({ ...NONE, operator: true })).toEqual({ member: true, propose: true, approve: false, invoice: true, decide: false });
  });

  it("lets an approver approve and decide, not propose or bill", () => {
    expect(accessFor({ ...NONE, approver: true })).toEqual({ member: true, propose: false, approve: true, invoice: false, decide: true });
  });

  it("never lets an agent approve, even with the approver role (C36)", () => {
    const access = accessFor({ ...NONE, approver: true, agent: true });
    expect(access.approve).toBe(false);
    expect(access.decide).toBe(false);
  });

  it("gives a clearer the pages to read, and no actions of the other roles", () => {
    expect(accessFor({ ...NONE, clearer: true })).toEqual({ member: true, propose: false, approve: false, invoice: false, decide: false });
    expect(labels({ ...NONE, clearer: true })).toEqual(["Dashboard", "Payments", "Invoices", "Escrow"]);
  });
});

describe("what the menu says", () => {
  it("names every role held", () => {
    expect(roleNames({ ...NONE, operator: true, approver: true })).toEqual(["Operator", "Approver"]);
    expect(roleNames(NONE)).toEqual([]);
  });

  it("lists what the wallet can do", () => {
    expect(abilities(accessFor({ ...NONE, operator: true }))).toEqual(["Propose payments", "Create invoices", "Execute approved payments"]);
    expect(abilities(accessFor(NONE))).toEqual(["See the treasury's rules and balances"]);
  });
});

/**
 * What each role sees in the internal app (W12). This only decides what the screens show: the contracts check every
 * role again on every call, so hiding a button is a convenience and never the protection.
 */

export type MyRoles = { operator: boolean; approver: boolean; agent: boolean; clearer: boolean };

export type Access = {
  /** Has a role in the treasury at all. Without one, only the dashboard is shown. */
  member: boolean;
  propose: boolean;
  approve: boolean;
  invoice: boolean;
  /** Sign or submit a decision about a held payment. */
  decide: boolean;
};

export const PAGES = [
  { href: "/", label: "Dashboard", membersOnly: false },
  { href: "/payments", label: "Payments", membersOnly: true },
  { href: "/invoices", label: "Invoices", membersOnly: true },
  { href: "/escrow", label: "Escrow", membersOnly: true },
] as const;

/** `roles` is undefined when nobody is connected or the roles aren't read yet: nothing is offered. */
export function accessFor(roles: MyRoles | undefined): Access {
  if (!roles) return { member: false, propose: false, approve: false, invoice: false, decide: false };
  const approve = roles.approver && !roles.agent; // an AGENT can never approve (C36)
  return {
    member: roles.operator || roles.approver || roles.agent || roles.clearer,
    propose: roles.operator,
    approve,
    invoice: roles.operator,
    decide: approve,
  };
}

export function pagesFor(access: Access) {
  return PAGES.filter((page) => access.member || !page.membersOnly);
}

export function roleNames(roles: MyRoles): string[] {
  const names: [boolean, string][] = [
    [roles.operator, "Operator"],
    [roles.approver, "Approver"],
    [roles.clearer, "Clearer"],
    [roles.agent, "Agent"],
  ];
  return names.filter(([held]) => held).map(([, name]) => name);
}

/** What this wallet can do here, in plain words, for the panel under the menu. */
export function abilities(access: Access): string[] {
  if (!access.member) return ["See the treasury's rules and balances"];
  const list: string[] = [];
  if (access.propose) list.push("Propose payments");
  if (access.approve) list.push("Approve payments");
  if (access.invoice) list.push("Create invoices");
  if (access.decide) list.push("Decide held payments");
  list.push("Execute approved payments");
  return list;
}

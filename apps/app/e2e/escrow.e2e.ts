import { expect, test, type Browser, type Page } from "@playwright/test";
import type { Address } from "viem";
import { APPROVER_1, APPROVER_2, AMOUNT, entryState, flaggedPayment, impersonateCustomer, OPERATOR, SAFE, usdcBalance } from "./chain";

// W9: maker-checker on the escrow (D57). FLAGGED payments are set up straight on the chain (e2e/chain.ts: an invoice
// billed to the payee, paid by the customer: PAYER_NOT_ALLOWED); then the screens: approver 1 signs, approver 2 checks
// and submits, and the cleared money moves to the Safe.

async function openAs(browser: Browser, account: Address): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/escrow?as=${account}`);
  await expect(page.getByTestId("e2e-wallet")).toHaveText(new RegExp(account.slice(0, 6), "i"));
  return page;
}

const safeUsdc = () => usdcBalance(SAFE);

test.describe.serial("escrow: checker signs, maker submits, cleared money moves to the Safe (W9)", () => {
  test.beforeAll(impersonateCustomer);

  test("approver 1 signs a clear; approver 2 checks and submits it; the money moves to the Safe", async ({ browser }) => {
    const { entryId } = await flaggedPayment();
    const checker = await openAs(browser, APPROVER_1);
    await checker.getByTestId(`held-${entryId}`).click();
    const card = checker.getByTestId(`payment-${entryId}`);
    await expect(card.getByText("FLAGGED: PAYER_NOT_ALLOWED")).toBeVisible();
    await card.getByRole("button", { name: "Sign: clear" }).click();
    await expect(card.getByText("Signed and shared: another approver can now submit it.")).toBeVisible();
    await expect(card.getByText("You signed this decision: another approver must submit it.")).toBeVisible({ timeout: 20_000 });
    await expect(card.getByRole("button", { name: /submit clear/ })).toHaveCount(0); // the checker can't be the maker

    const maker = await openAs(browser, APPROVER_2);
    await maker.getByTestId(`held-${entryId}`).click();
    const makerCard = maker.getByTestId(`payment-${entryId}`);
    await expect(makerCard.getByText(`Clear payment #${entryId}: the treasury may take the money.`)).toBeVisible({ timeout: 20_000 });
    await expect(makerCard.getByText(/signature checked in this browser/)).toBeVisible();
    await makerCard.getByRole("button", { name: "I checked it: submit clear" }).click();
    await expect(maker.getByTestId(`cleared-${entryId}`)).toBeVisible({ timeout: 30_000 });
    await expect(makerCard).toHaveCount(0);
    expect(await entryState(entryId)).toBe(2); // CLEARED

    const before = await safeUsdc();
    await maker.getByRole("button", { name: "Move 1 payment to the Safe" }).click();
    await expect(maker.getByText("No cleared payments waiting.")).toBeVisible({ timeout: 30_000 });
    expect((await safeUsdc()) - before).toBe(AMOUNT);
    expect(await entryState(entryId)).toBe(5); // SETTLED
  });

  test("approver 2 signs a reject with a reason; approver 1 submits it", async ({ browser }) => {
    const { entryId } = await flaggedPayment();
    const checker = await openAs(browser, APPROVER_2);
    await checker.getByTestId(`held-${entryId}`).click();
    const card = checker.getByTestId(`payment-${entryId}`);
    await card.getByLabel(`Reject reason for payment ${entryId}`).fill("wrong_payer");
    await card.getByRole("button", { name: "Sign: reject" }).click();
    await expect(card.getByText("Signed and shared: another approver can now submit it.")).toBeVisible();

    const maker = await openAs(browser, APPROVER_1);
    await maker.getByTestId(`held-${entryId}`).click();
    const makerCard = maker.getByTestId(`payment-${entryId}`);
    await expect(makerCard.getByText(`Reject payment #${entryId} (WRONG_PAYER): the payer may take the money back.`)).toBeVisible({ timeout: 20_000 });
    await makerCard.getByRole("button", { name: "I checked it: submit reject" }).click();
    await expect(makerCard).toHaveCount(0, { timeout: 30_000 });
    expect(await entryState(entryId)).toBe(4); // REJECTED: the payer claims it back (W10)
  });

  test("the operator (the invoices' issuer, not an approver) can't decide", async ({ browser }) => {
    const { entryId } = await flaggedPayment();
    const page = await openAs(browser, OPERATOR);
    await page.getByTestId(`held-${entryId}`).click();
    const card = page.getByTestId(`payment-${entryId}`);
    await expect(card.getByText("Waiting for two approvers.")).toBeVisible();
    await expect(card.getByRole("button", { name: "Sign: clear" })).toHaveCount(0);
  });
});

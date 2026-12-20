import { expect, test, type Browser, type Page } from "@playwright/test";
import type { Address } from "viem";
import { APPROVER_1, AMOUNT, CUSTOMER, entryState, impersonateCustomer, OPERATOR, rejectedPayment, usdcBalance } from "./chain";

// W10: the customer takes rejected money back on the pay app (`claimRefund`, pull-based, C45). Rejected payments are
// set up straight on the chain (e2e/chain.ts: maker-checker reject with reason WRONG_PAYER).
const PAY = "http://localhost:3102";
const REFUNDED = 6;

async function open(browser: Browser, url: string, account: Address): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  const target = new URL(url);
  target.searchParams.set("as", account);
  await page.goto(target.toString());
  await expect(page.getByTestId("e2e-wallet")).toHaveText(new RegExp(account.slice(0, 6), "i"));
  return page;
}

test.describe.serial("refunds: a rejected payment goes back to its payer (W10)", () => {
  test.beforeAll(impersonateCustomer);

  test("the treasury sees it waiting; the customer claims it on /refunds", async ({ browser }) => {
    const { entryId } = await rejectedPayment();
    const internal = await open(browser, "http://localhost:3100/escrow", OPERATOR);
    await expect(internal.getByTestId(`rejected-${entryId}`)).toContainText("WRONG_PAYER");

    const page = await open(browser, `${PAY}/refunds`, CUSTOMER);
    const refund = page.getByTestId(`refund-${entryId}`);
    await expect(refund.getByText("Rejected (WRONG_PAYER): you can take this money back.")).toBeVisible();
    const before = await usdcBalance(CUSTOMER);
    await refund.getByRole("button", { name: "Claim 20 USDC back" }).click();
    await expect(refund.getByText("Refunded to you.")).toBeVisible({ timeout: 30_000 });
    await expect(refund.getByRole("button")).toHaveCount(0);
    expect((await usdcBalance(CUSTOMER)) - before).toBe(AMOUNT);
    expect(await entryState(entryId)).toBe(REFUNDED);
  });

  test("the invoice page offers the same claim to its payer, and to nobody else", async ({ browser }) => {
    const { entryId, invoiceId } = await rejectedPayment();
    const other = await open(browser, `${PAY}/invoice/${invoiceId}`, APPROVER_1);
    await expect(other.getByTestId(`entry-${entryId}`)).toContainText("Rejected (WRONG_PAYER)");
    await expect(other.getByTestId(`entry-${entryId}`).getByRole("button")).toHaveCount(0);

    const page = await open(browser, `${PAY}/invoice/${invoiceId}`, CUSTOMER);
    await page.getByTestId(`entry-${entryId}`).getByRole("button", { name: "Claim 20 USDC back" }).click();
    await expect(page.getByTestId(`entry-${entryId}`)).toContainText("Refunded.", { timeout: 30_000 });
    expect(await entryState(entryId)).toBe(REFUNDED);
  });

  test("a wallet with no rejected payments sees nothing to claim", async ({ browser }) => {
    const page = await open(browser, `${PAY}/refunds`, APPROVER_1);
    await expect(page.getByText("No refunds for this wallet.")).toBeVisible();
  });
});

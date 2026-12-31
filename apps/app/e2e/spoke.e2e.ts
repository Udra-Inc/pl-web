import { expect, test, type Browser, type Page } from "@playwright/test";
import { type Address } from "viem";
import {
  APPROVER_1,
  approveGateway,
  AMOUNT,
  baseInvoice,
  CUSTOMER,
  deliverAgain,
  entryState,
  impersonateCustomer,
  newestEntry,
  OPERATOR,
  PAYEE,
  payFromBase,
  rejectEntry,
  stuckPaymentFromBase,
  usdcBalance,
} from "./chain";

// W11b: hub invoices paid from Base through the SpokeGateway, and rejected money sent back there. One Anvil plays both
// chains through the contracts repo's loopback CCIP router, which delivers at once (or fails, and can be run again).
// Runs last (file name order): it leaves CLEARED payments behind, and the escrow test counts them.
const APP = "http://localhost:3100";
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

test.describe.serial("pay from Base, refund to Base (W11b)", () => {
  test.beforeAll(impersonateCustomer);

  test("the operator bills a payer on Base; the payer sees the fee, pays, and it clears", async ({ browser }) => {
    const operator = await open(browser, `${APP}/invoices`, OPERATOR);
    const form = operator.locator("section").filter({ has: operator.getByRole("heading", { name: "Create an invoice", exact: true }) });
    await form.getByLabel("Bill to").fill(CUSTOMER);
    await form.getByLabel("Amount").fill("15");
    await form.getByLabel("They pay from").selectOption({ label: "Base Sepolia" });
    await form.getByRole("button", { name: "Create invoice" }).click();
    await expect(form.getByText(/^Invoice #\d+ created\.$/)).toBeVisible({ timeout: 60_000 });

    const page = await open(browser, await form.getByLabel("Pay link").inputValue(), CUSTOMER);
    await expect(page.getByRole("heading", { name: "Pay from Base Sepolia" })).toBeVisible();
    await expect(page.getByTestId("ccip-fee")).toContainText("about 0.001 ETH"); // the local router's fee
    const before = await usdcBalance(CUSTOMER);
    await page.getByRole("button", { name: "Pay 15 USDC" }).click();
    await expect(page.getByTestId("invoice-status")).toHaveText("Paid", { timeout: 60_000 });
    await expect(page.getByText(/paid 15 USDC: Received and cleared/)).toBeVisible({ timeout: 30_000 });
    expect(before - (await usdcBalance(CUSTOMER))).toBe(15_000_000n);
  });

  test("while a payment is on its way, no browser lets the payer pay again; it lands after a manual delivery", async ({ browser }) => {
    const invoiceId = await baseInvoice(CUSTOMER);
    const messageId = await stuckPaymentFromBase(invoiceId);

    // Two separate browser profiles: what is travelling is read from the chains, not remembered by one browser
    const first = await open(browser, `${PAY}/invoice/${invoiceId}`, CUSTOMER);
    const second = await open(browser, `${PAY}/invoice/${invoiceId}`, CUSTOMER);
    for (const page of [first, second]) {
      await expect(page.getByTestId("on-the-way")).toContainText("20 USDC left Base Sepolia.");
      await expect(page.getByTestId("invoice-status")).toHaveText("Open");
      await expect(page.getByText("The rest of this invoice is already on its way: don't pay it again.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Pay 20 USDC" })).toBeDisabled();
    }

    await deliverAgain(messageId);
    await expect(first.getByTestId("invoice-status")).toHaveText("Paid", { timeout: 40_000 });
    await expect(first.getByTestId("on-the-way")).toHaveCount(0, { timeout: 40_000 });
  });

  test("a page that hasn't noticed the payment yet still refuses a second one before sending", async ({ browser }) => {
    const invoiceId = await baseInvoice(CUSTOMER);
    await approveGateway(AMOUNT); // so the click goes straight to the payment, with no approval step before it
    const page = await (await browser.newContext()).newPage();
    await page.clock.install();
    await page.goto(`${PAY}/invoice/${invoiceId}?as=${CUSTOMER}`);
    const button = page.getByRole("button", { name: "Pay 20 USDC" });
    await expect(button).toBeEnabled();
    await expect(page.getByText(/^Two confirmations/)).toHaveCount(0);
    await page.clock.pauseAt(new Date(Date.now() + 60_000)); // no timers from here on: the page can't refresh by itself

    await payFromBase(invoiceId);
    const entries = await newestEntry();
    await expect(page.getByTestId("invoice-status")).toHaveText("Open"); // out of date, as intended
    await button.click();
    await expect(page.getByText("This invoice is paid in full.")).toBeVisible();
    expect(await newestEntry()).toBe(entries); // nothing was sent
  });

  test("a rejected payment from Base is sent back there from /escrow; an unknown invoice is named as such", async ({ browser }) => {
    await payFromBase(999_999n);
    const unknown = await newestEntry();
    const invoiceId = await baseInvoice(PAYEE); // billed to someone else: the customer's money is FLAGGED
    await payFromBase(invoiceId);
    const entryId = await newestEntry();
    await rejectEntry(entryId, "WRONG_PAYER");

    const internal = await open(browser, `${APP}/escrow`, APPROVER_1);
    await internal.getByTestId(`held-${unknown}`).click();
    const strange = internal.getByTestId(`payment-${unknown}`);
    await expect(strange).toContainText("for invoice #999999");
    await expect(strange).toContainText("From, on Base Sepolia");
    await expect(strange).toContainText("Unknown invoice: there is no such number.");
    const rejected = internal.getByTestId(`rejected-${entryId}`);
    await expect(rejected).toContainText("You pay the cross-chain fee: 0.001 ETH.");
    const before = await usdcBalance(CUSTOMER);
    await rejected.getByRole("button", { name: "Send back to Base Sepolia" }).click();
    await expect(internal.getByTestId("refund-sent")).toContainText(`Payment #${entryId} is on its way back to its payer.`, { timeout: 30_000 });
    await expect(rejected).toHaveCount(0, { timeout: 30_000 });
    expect((await usdcBalance(CUSTOMER)) - before).toBe(AMOUNT);
    expect(await entryState(entryId)).toBe(REFUNDED);

    const page = await open(browser, `${PAY}/invoice/${invoiceId}`, CUSTOMER);
    await expect(page.getByTestId(`entry-${entryId}`)).toContainText("Refunded to Base Sepolia.");
  });
});

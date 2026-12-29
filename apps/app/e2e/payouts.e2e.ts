import { expect, test, type Browser, type Page } from "@playwright/test";
import { parseEther, type Address } from "viem";
import { SPOKE_SELECTOR } from "@tpl/shared/policy";
import {
  APPROVER_1,
  APPROVER_2,
  BASE_PAYEE,
  chain,
  deliverAgain,
  finalize,
  newestPayout,
  OPERATOR,
  pauseBase,
  releaseNewestHeld,
  SAFE,
  setCcipFee,
  usdcBalance,
  whileBaseIsStuck,
} from "./chain";

// W11c: the treasury pays a payee on Base from the app. One Anvil plays both chains through the contracts repo's
// loopback CCIP router, which delivers at once, or fails and can be run again (CCIP's manual execution).
const FEE = parseEther("0.001"); // the local router's

async function openAs(browser: Browser, account: Address): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/payments?as=${account}`);
  await expect(page.getByTestId("e2e-wallet")).toHaveText(new RegExp(account.slice(0, 6), "i"));
  return page;
}

const section = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title }) });

async function fill(page: Page, amount: string) {
  const propose = section(page, "1 · Propose a payment");
  await propose.getByLabel("Payee (active)").selectOption(`${SPOKE_SELECTOR}:${BASE_PAYEE}`);
  await propose.getByLabel("Token").selectOption({ label: "USDC" });
  await propose.getByLabel("Amount").fill(amount);
  return propose;
}

/** Proposes a payment under the auto limit (no approvals) and opens it for execution. */
async function proposeAndReview(browser: Browser, amount: string) {
  const page = await openAs(browser, OPERATOR);
  const propose = await fill(page, amount);
  await expect(propose.getByText("ALLOW", { exact: true })).toBeVisible();
  await propose.getByRole("button", { name: "Sign and submit proposal" }).click();
  await expect(propose.getByText("Proposed and shared: approvers see it under Open proposals.")).toBeVisible({ timeout: 60_000 });
  const item = section(page, "Open proposals").getByRole("listitem").filter({ hasText: `Pay ${amount} USDC` });
  await item.getByRole("button", { name: "Review" }).click();
  return { page, execute: section(page, "3 · Execute") };
}

async function executeNow(execute: ReturnType<typeof section>) {
  await execute.getByRole("button", { name: "Execute payment" }).click();
  await expect(execute.getByText("The proposal was already executed: nothing to do")).toBeVisible({ timeout: 60_000 });
}

test.describe.serial("payouts to Base (W11c)", () => {
  test("propose → 2 approvals → execute: the payee on Base is paid, the unused fee is back in the Safe", async ({ browser }) => {
    const payeeBefore = await usdcBalance(BASE_PAYEE);
    const safeBefore = await usdcBalance(SAFE);
    const ethBefore = await chain.getBalance({ address: SAFE });

    const operator = await openAs(browser, OPERATOR);
    const propose = await fill(operator, "150.5");
    await expect(propose.getByLabel("Token").getByRole("option")).toHaveText(["USDC", "CCIP-BnM"]); // what the lane carries
    await expect(propose.getByTestId("payout-fee")).toContainText("The fee is 0.001 ETH now");
    await expect(propose.getByTestId("payout-fee")).toContainText("up to 0.002 ETH");
    await expect(propose.getByText("needs 2 approvals")).toBeVisible();
    await propose.getByRole("button", { name: "Sign and submit proposal" }).click();
    await expect(propose.getByText("Proposed and shared: approvers see it under Open proposals.")).toBeVisible({ timeout: 60_000 });

    for (const approver of [APPROVER_1, APPROVER_2]) {
      const page = await openAs(browser, approver);
      await section(page, "Open proposals").getByRole("button", { name: "Review" }).click();
      const approve = section(page, "2 · Approve");
      const summary = approve.getByRole("listitem");
      await expect(summary).toHaveCount(1); // two calls, one payment
      await expect(summary).toContainText("Pay 150.5 USDC to 0x71bE…5788 on Base Sepolia");
      await expect(summary).toContainText("with up to 0.002 ETH for the cross-chain fee");
      await approve.getByRole("button", { name: "I checked the payment: sign approval" }).click();
      await expect(approve.getByText("Approval saved: whoever executes sees it with the proposal.")).toBeVisible();
    }

    const page = await openAs(browser, APPROVER_1);
    await section(page, "Open proposals").getByRole("button", { name: "Review" }).click();
    await executeNow(section(page, "3 · Execute"));
    await expect(page.getByTestId(`payout-${await newestPayout()}`)).toContainText("150.5 USDC to 0x71bE…5788 · Delivered", { timeout: 40_000 });
    expect((await usdcBalance(BASE_PAYEE)) - payeeBefore).toBe(150_500_000n);
    expect(safeBefore - (await usdcBalance(SAFE))).toBe(150_500_000n);
    expect(ethBefore - (await chain.getBalance({ address: SAFE }))).toBe(FEE);
  });

  test("a stuck payout shows Sent, then In transit once final, then Delivered, in any browser", async ({ browser }) => {
    test.setTimeout(240_000);
    const { page, execute } = await proposeAndReview(browser, "5");
    const before = await usdcBalance(BASE_PAYEE);
    await whileBaseIsStuck(async () => executeNow(execute));
    const messageId = await newestPayout();
    await expect(page.getByTestId(`payout-${messageId}`)).toContainText("· Sent");
    expect(await usdcBalance(BASE_PAYEE)).toBe(before);

    await finalize();
    const other = await openAs(browser, APPROVER_1); // nothing is remembered by the first browser alone
    await expect(other.getByTestId(`payout-${messageId}`)).toContainText("In transit");
    await deliverAgain(messageId);
    await expect(other.getByTestId(`payout-${messageId}`)).toContainText("Delivered", { timeout: 60_000 });
    expect((await usdcBalance(BASE_PAYEE)) - before).toBe(5_000_000n);
  });

  test("paused on Base: the page says so first; the payout is held there, and delivered once released", async ({ browser }) => {
    test.setTimeout(240_000);
    const { page, execute } = await proposeAndReview(browser, "6");
    await pauseBase(true);
    try {
      await expect(execute.getByText(/Base Sepolia has paused what arrives from Sepolia/)).toBeVisible({ timeout: 40_000 });
      await executeNow(execute);
    } finally {
      await pauseBase(false);
    }
    const row = page.getByTestId(`payout-${await newestPayout()}`);
    await expect(row).toContainText("Held on Base", { timeout: 40_000 });
    await expect(row).toContainText("LANE_PAUSED");
    await releaseNewestHeld();
    await expect(row).toContainText("Delivered", { timeout: 60_000 });
  });

  test("a fee above what was signed stops the execution before any transaction; it goes through once the fee falls", async ({ browser }) => {
    const { page, execute } = await proposeAndReview(browser, "7");
    const button = execute.getByRole("button", { name: "Execute payment" });
    await expect(button).toBeEnabled({ timeout: 30_000 });
    const sent = await chain.getTransactionCount({ address: OPERATOR });
    try {
      await setCcipFee(FEE * 2n + 1n);
      await expect(execute.getByText(/more than the 0\.002 ETH this proposal allows/)).toBeVisible({ timeout: 40_000 });
      await expect(button).toBeDisabled();
      expect(await chain.getTransactionCount({ address: OPERATOR })).toBe(sent + 1); // only this test's own setCcipFee
    } finally {
      await setCcipFee(FEE);
    }
    await expect(button).toBeEnabled({ timeout: 40_000 });
    await executeNow(execute);
    await expect(page.getByTestId(`payout-${await newestPayout()}`)).toContainText("Delivered", { timeout: 40_000 });
  });
});

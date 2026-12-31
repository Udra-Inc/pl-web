import { expect, test, type Browser, type Page } from "@playwright/test";
import { createPublicClient, erc20Abi, http } from "viem";
import { foundry } from "viem/chains";
import { treasurySafeAddress, usdcAddress } from "@tpl/shared/generated";
import { HUB_SELECTOR } from "@tpl/shared/policy";

// Anvil's default accounts, as DeployHub's local config uses them (05b §1.9): operator = 5, approvers = 6, 7, 8,
// payee = 10. Anvil holds their keys, so the test wallet never sees one.
const OPERATOR = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
const APPROVER_1 = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
const APPROVER_2 = "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955";
const PAYEE = "0xBcd4042DE499D14e55001CcbB24a551F3b954096";
const AMOUNT = "150"; // above the $100 auto limit, below $2,000: NEEDS_APPROVAL, 2 approvals (05b §1.9)

const chain = createPublicClient({ chain: foundry, transport: http("http://127.0.0.1:8545") });
const usdcBalance = (account: `0x${string}`) =>
  chain.readContract({ address: usdcAddress[foundry.id], abi: erc20Abi, functionName: "balanceOf", args: [account] });

/** A browser profile per person: each gets its own storage, like the three Chrome profiles of the manual run. */
async function openAs(browser: Browser, account: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/payments?as=${account}`);
  await expect(page.getByTestId("e2e-wallet")).toHaveText(new RegExp(`${account.slice(0, 6)}`, "i"));
  return page;
}

const section = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title }) });

test.describe.serial("payment above the auto limit: propose → 2 approvals → execute, no copy and paste (W3, B1b)", () => {
  let payeeBefore: bigint;
  let safeBefore: bigint;

  test("the operator proposes and the package is shared", async ({ browser }) => {
    payeeBefore = await usdcBalance(PAYEE);
    safeBefore = await usdcBalance(treasurySafeAddress[foundry.id]);
    const page = await openAs(browser, OPERATOR);
    const propose = section(page, "New payment");
    await propose.getByLabel("Pay to").selectOption(`${HUB_SELECTOR}:${PAYEE}`);
    await propose.getByLabel("Token").selectOption({ label: "USDC" });
    await propose.getByLabel("Amount").fill(AMOUNT);
    await expect(propose.getByText("Two approvers must sign")).toBeVisible();
    await propose.getByRole("button", { name: "Sign and submit proposal" }).click();
    await expect(propose.getByText("Proposed and shared: approvers see it under Open proposals.")).toBeVisible({ timeout: 60_000 });
    await expect(propose.getByLabel("Amount")).toHaveValue(""); // W12: ready for the next one
    await expect(propose.getByLabel("Pay to")).toHaveValue("");
  });

  for (const [n, approver] of [
    [1, APPROVER_1],
    [2, APPROVER_2],
  ] as const) {
    test(`approver ${n} picks it from Open proposals and signs`, async ({ browser }) => {
      const page = await openAs(browser, approver);
      const list = section(page, "Open proposals");
      await expect(list.getByText(`Pay ${AMOUNT} USDC`)).toBeVisible();
      await expect(list.getByText(`${n - 1} approval${n - 1 === 1 ? "" : "s"} so far`)).toBeVisible();
      await list.getByRole("button", { name: "Review" }).click();
      const approve = section(page, "Review payment");
      await expect(approve.getByText(`Pay ${AMOUNT} USDC`)).toBeVisible();
      await approve.getByRole("button", { name: "I checked it: sign" }).click();
      await expect(approve.getByText("Approval saved: whoever executes sees it with the proposal.")).toBeVisible();
    });
  }

  test("a tampered approval is caught before any transaction (W3a)", async ({ browser }) => {
    const page = await openAs(browser, APPROVER_1);
    await section(page, "Open proposals").getByRole("button", { name: "Review" }).click();
    const execute = section(page, "Execute");
    await execute.getByText("Paste a package by hand").click();
    const box = execute.locator("textarea").nth(1);
    const original = await box.inputValue();
    await box.fill(original.replace(/"nonce": "(\d+)"/, (_m, nonce: string) => `"nonce": "${BigInt(nonce) + 1n}"`));
    await expect(execute.getByText(/doesn't match its signature/)).toBeVisible();
    await expect(execute.getByRole("button", { name: /Execute payment|Checking/ })).toBeDisabled();
  });

  test("anyone executes with the saved approvals; the payee is paid; the proposal leaves the list", async ({ browser }) => {
    const page = await openAs(browser, APPROVER_1);
    await section(page, "Open proposals").getByRole("button", { name: "Review" }).click();
    const execute = section(page, "Execute");
    await expect(execute.getByText("Approvals: 2 of 2 needed")).toBeVisible();
    const packages = await execute.locator("textarea").evaluateAll((boxes) => boxes.map((box) => (box as HTMLTextAreaElement).value));
    await execute.getByRole("button", { name: "Execute payment" }).click();
    await expect(execute.getByText(/^Transaction 0x/)).toBeVisible({ timeout: 60_000 });
    await expect(execute.getByText(/reverted|failed/)).toHaveCount(0);

    const paid = BigInt(AMOUNT) * 1_000_000n; // USDC has 6 decimals
    await expect.poll(() => usdcBalance(PAYEE)).toBe(payeeBefore + paid);
    expect(await usdcBalance(treasurySafeAddress[foundry.id])).toBe(safeBefore - paid);
    await expect(section(page, "Open proposals").getByText("Nothing waiting.")).toBeVisible({ timeout: 30_000 });

    // W12: the panel says what was paid and empties itself.
    await expect(execute.getByTestId("executed")).toContainText(`Pay ${AMOUNT} USDC`);
    await expect(execute.locator("textarea").first()).toHaveValue("");

    // W3a: the same package can't be executed again.
    await execute.getByText("Paste a package by hand").click();
    await execute.locator("textarea").nth(0).fill(packages[0]!);
    await execute.locator("textarea").nth(1).fill(packages[1]!);
    await expect(execute.getByText("The proposal was already executed: nothing to do")).toBeVisible({ timeout: 30_000 });
    await expect(execute.getByRole("button", { name: "Execute payment" })).toBeDisabled();
  });
});

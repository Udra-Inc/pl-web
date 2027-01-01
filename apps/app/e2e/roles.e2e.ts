import { expect, test, type Browser, type Page } from "@playwright/test";
import { HUB_SELECTOR } from "@tpl/shared/policy";

// W12: each role gets its own screens. This is only about what is shown; the contract tests cover who may do what.
const OPERATOR = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
const APPROVER = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
const OUTSIDER = "0xBcd4042DE499D14e55001CcbB24a551F3b954096"; // a payee: known to the treasury, but no role
const PAY = "http://localhost:3102";

async function openAs(browser: Browser, account: string, path: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${path}?as=${account}`);
  await expect(page.getByTestId("e2e-wallet")).toHaveText(new RegExp(account.slice(0, 6), "i"));

  return page;
}

const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const menu = (page: Page) => page.getByRole("navigation", { name: "Main" }).getByRole("link");

test("an operator proposes and bills; no approval panel", async ({ browser }) => {
  const page = await openAs(browser, OPERATOR, "/payments");
  await expect(page.getByTestId("my-role")).toContainText("Operator");
  await expect(heading(page, "New payment")).toBeVisible();
  await expect(heading(page, "Execute")).toBeVisible();
  await expect(heading(page, "Review payment")).toHaveCount(0);
  await menu(page).filter({ hasText: "Invoices" }).click();
  await expect(heading(page, "Create an invoice")).toBeVisible();
});

test("an approver approves; no propose or invoice form", async ({ browser }) => {
  const page = await openAs(browser, APPROVER, "/payments");
  await expect(page.getByTestId("my-role")).toContainText("Approver");
  await expect(heading(page, "Review payment")).toBeVisible();
  await expect(heading(page, "New payment")).toHaveCount(0);
  await menu(page).filter({ hasText: "Invoices" }).click();
  await expect(page.getByRole("heading", { name: "Invoices", exact: true, level: 2 })).toBeVisible();
  await expect(heading(page, "Create an invoice")).toHaveCount(0);
});

test("a wallet without a role gets the dashboard only, by menu or by address", async ({ browser }) => {
  const page = await openAs(browser, OUTSIDER, "/payments");
  await expect(heading(page, "This wallet has no treasury role")).toBeVisible();
  await expect(heading(page, "Execute")).toHaveCount(0);
  await expect(menu(page)).toHaveText(["Dashboard"]);
});

test("Clear empties the form", async ({ browser }) => {
  const page = await openAs(browser, OPERATOR, "/invoices");
  const amount = page.getByLabel("Amount");
  const clear = page.getByRole("button", { name: "Clear", exact: true });
  await expect(clear).toBeDisabled();
  await amount.fill("12");
  await clear.click();
  await expect(amount).toHaveValue("");
});

test("the rules follow the amount: alone, with approvals, denied; the calico wakes up for a denial (D89)", async ({ browser }) => {
  const page = await openAs(browser, OPERATOR, "/payments");
  await expect(page).toHaveTitle("Payments | Udra Treasury Layer");

  const form = page.locator("section").filter({ has: heading(page, "New payment") });
  await form.getByLabel("Pay to").selectOption(`${HUB_SELECTOR}:${OUTSIDER}`);
  await form.getByLabel("Token").selectOption({ label: "USDC" });
  
  const row = (rule: string) => form.locator("dl > div").filter({ hasText: rule });

  await form.getByLabel("Amount").fill("50");
  await expect(form.getByText("Allowed, no approval needed")).toBeVisible();
  await expect(row("Budget")).toContainText("Pass");

  await form.getByLabel("Amount").fill("150");
  await expect(form.getByText("Two approvers must sign")).toBeVisible();
  await expect(form.getByRole("img", { name: "0 of 2 approvers signed" })).toBeVisible();
  await expect(form.getByTestId("cat-asleep")).toBeVisible();

  await form.getByLabel("Amount").fill("2500");
  await expect(form.getByText("Denied. Lower the amount")).toBeVisible();
  await expect(row("Payment limit")).toContainText("Blocked");
  await expect(row("Payee")).toContainText("Pass");
  await expect(form.getByTestId("cat-awake")).toBeVisible();
  await expect(form.getByRole("button", { name: "Sign and submit proposal" })).toBeDisabled();
});

test("while a request runs the form is locked: two clicks send one transaction, and a message follows it (D89)", async ({ browser }) => {
  const page = await openAs(browser, OPERATOR, "/invoices");
  let sent = 0;
  await page.route(/:8545/, async (route) => {
    const body = route.request().postData() ?? "";
    if (body.includes("eth_sendTransaction")) sent++;
    if (/eth_sendTransaction|eth_getTransactionReceipt/.test(body)) await new Promise((resolve) => setTimeout(resolve, 1_500)); // a slow wallet and chain
    await route.continue();
  });

  const amount = page.getByLabel("Amount");
  await amount.fill("12");

  const button = page.getByRole("button", { name: /Create invoice|Waiting for your wallet/ });
  await button.dblclick();
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(amount).toBeDisabled();
  await expect(page.getByRole("button", { name: "Clear", exact: true })).toBeDisabled();
  await expect(page.getByText("Check your wallet and confirm.")).toBeVisible();
  await expect(page.getByText("Request sent. Waiting for the chain to confirm it.")).toBeVisible();
  await expect(page.getByText("The invoice is on-chain. Copy its pay link to send it.")).toBeVisible({ timeout: 30_000 });
  await expect(amount).toHaveValue("");
  await expect(amount).toBeEnabled();
  expect(sent).toBe(1);
});

test("a zip renamed to .pdf is refused before the invoice exists; Clear makes the form usable again", async ({ browser }) => {
  const page = await openAs(browser, OPERATOR, "/invoices");
  await expect(page.getByText("PDF, PNG or JPEG, up to 10 MB")).toBeVisible();
  await page.getByLabel("Amount").fill("12");

  const create = page.getByRole("button", { name: "Create invoice" });
  await expect(create).toBeEnabled();

  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "invoice.pdf", mimeType: "application/pdf", buffer: Buffer.from([0x50, 0x4b, 3, 4]) });
  await expect(page.getByText("This file isn't a PDF, PNG or JPEG. Choose another one.")).toBeVisible();
  await expect(create).toBeDisabled();
  
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByLabel("Amount").fill("12");
  await expect(create).toBeEnabled();
});

test("an address that doesn't exist says so and leads back, in both apps", async ({ page }) => {
  for (const [origin, button, title] of [
    ["", "Go to the dashboard", "Udra Treasury Layer"],
    [PAY, "Find your invoice", "Pay an invoice | Udra Treasury Layer"],
  ] as const) {
    const answer = await page.goto(`${origin}/no-such-page`);
    expect(answer?.status()).toBe(404);
    await expect(heading(page, "Page not found")).toBeVisible();
    await expect(page).toHaveTitle("Page not found | Udra Treasury Layer");
    await page.getByRole("link", { name: button }).click();
    await expect(page).toHaveTitle(title);
  }
});

test("a wallet that says no: nothing is sent, the reason is shown, and the form still works", async ({ browser }) => {
  const page = await openAs(browser, OPERATOR, "/invoices");
  let refuse = true;
  await page.route(/:8545/, async (route) => {
    const request = JSON.parse(route.request().postData() ?? "{}");
    if (refuse && request.method === "eth_sendTransaction") {
      refuse = false;
      return route.fulfill({ json: { jsonrpc: "2.0", id: request.id, error: { code: 4001, message: "User rejected the request." } } });
    }
    await route.continue();
  });

  const amount = page.getByLabel("Amount");
  const create = page.getByRole("button", { name: "Create invoice" });
  await amount.fill("13");
  await create.click();
  await expect(page.getByText("The invoice was not created.")).toBeVisible();
  await expect(page.getByText("User rejected the request.")).toBeVisible();
  await expect(amount).toHaveValue("13"); // nothing to type again
  await create.click();
  await expect(page.getByText(/^Invoice #\d+ created\.$/)).toBeVisible({ timeout: 30_000 });
});

test("leaving while a request runs: the message still says how it ended", async ({ browser }) => {
  const page = await openAs(browser, OPERATOR, "/invoices");
  await page.route(/:8545/, async (route) => {
    if ((route.request().postData() ?? "").includes("eth_sendTransaction")) await new Promise((resolve) => setTimeout(resolve, 2_000));
    await route.continue();
  });
  await page.getByLabel("Amount").fill("14");
  await page.getByRole("button", { name: "Create invoice" }).click();
  await expect(page.getByText("Check your wallet and confirm.")).toBeVisible();
  await menu(page).filter({ hasText: "Escrow" }).click();
  await expect(page).toHaveTitle("Escrow | Udra Treasury Layer");
  await expect(page.getByText("The invoice is on-chain. Copy its pay link to send it.")).toBeVisible({ timeout: 30_000 });
});

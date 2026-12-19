import { expect, test, type Browser, type Page } from "@playwright/test";
import { createTestClient, http, parseEther, type Address } from "viem";
import { foundry } from "viem/chains";

// W8: an operator bills the customer with a document in the internal app; the customer opens the pay link in the pay
// app (its own origin, D66), sees the document verified against the on-chain hash, and pays into the Escrow.
// DeployHub's local config (05b §1.9): operator = Anvil account 5, approver = 6, customer = 12 (1,000 USDC). Anvil
// unlocks only accounts 0–9, so the customer is impersonated (Anvil then signs for it) and given gas money.
const OPERATOR = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
const APPROVER = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
const CUSTOMER = "0xFABB0ac9d68B0B445fB7357272Ff202C5651694a";

const pdf = (text: string) => ({ name: "invoice.pdf", mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.7\n${text}\n%%EOF\n`) });

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext({ acceptDownloads: true })).newPage();
}

/** The operator creates an invoice for `payer` with an optional document; returns its id and the pay link shown. */
async function billCustomer(browser: Browser, amount: string, document?: ReturnType<typeof pdf>): Promise<{ id: string; link: string }> {
  const page = await newPage(browser);
  await page.goto(`/invoices?as=${OPERATOR}`);
  await expect(page.getByTestId("e2e-wallet")).toHaveText(/0x9965/i);
  const form = page.locator("section").filter({ has: page.getByRole("heading", { name: "Create an invoice", exact: true }) });
  await form.getByLabel("Payer address").fill(CUSTOMER);
  await form.getByLabel("Amount").fill(amount);
  if (document) await form.locator('input[type="file"]').setInputFiles(document);
  await form.getByRole("button", { name: "Create invoice" }).click();
  const created = form.getByText(/^Invoice #\d+ created\.$/);
  await expect(created).toBeVisible({ timeout: 60_000 });
  const id = /#(\d+)/.exec((await created.textContent()) ?? "")![1]!;
  const linkBox = form.getByLabel("Pay link");
  await expect(linkBox).toHaveValue(document ? /#doc=[A-Za-z0-9_-]{43}$/ : new RegExp(`/invoice/${id}$`), { timeout: 60_000 });
  const link = await linkBox.inputValue();
  await page.context().close();
  return { id, link };
}

/** Opens a pay link as `account` (the test wallet reads `?as=`; it goes before the fragment). */
async function openAs(browser: Browser, link: string, account: Address): Promise<Page> {
  const url = new URL(link);
  url.searchParams.set("as", account);
  const page = await newPage(browser);
  await page.goto(url.toString());
  await expect(page.getByTestId("e2e-wallet")).toHaveText(new RegExp(account.slice(0, 6), "i"));
  return page;
}

test.describe.serial("pay page: link → verified document → approve + pay → CLEARED (W8)", () => {
  test.beforeAll(async () => {
    const anvil = createTestClient({ chain: foundry, mode: "anvil", transport: http("http://127.0.0.1:8545") });
    await anvil.impersonateAccount({ address: CUSTOMER });
    await anvil.setBalance({ address: CUSTOMER, value: parseEther("1") });
  });

  test("the customer opens the link, the document checks out, and the payment clears", async ({ browser }) => {
    const { id, link } = await billCustomer(browser, "25", pdf("Invoice for 25 USDC"));
    expect(link).toMatch(new RegExp(`^http://localhost:3102/invoice/${id}#doc=`));

    const page = await openAs(browser, link, CUSTOMER);
    await expect(page.getByTestId("invoice-status")).toHaveText("Open");
    const doc = page.getByTestId("document");
    await expect(doc.getByText("Verified: it matches the hash on the invoice.")).toBeVisible();
    const download = page.waitForEvent("download");
    await doc.getByRole("link", { name: `Download invoice-${id}.pdf` }).click();
    expect((await download).suggestedFilename()).toBe(`invoice-${id}.pdf`);

    await expect(page.getByLabel("Amount (USDC)")).toHaveValue("25");
    await page.getByRole("button", { name: "Pay 25 USDC" }).click();
    await expect(page.getByTestId("pay-result")).toHaveText(/Received and cleared: the treasury can take it\./, { timeout: 60_000 });
    await expect(page.getByTestId("invoice-status")).toHaveText("Paid", { timeout: 30_000 });
    await expect(page.getByText("This invoice is paid in full.")).toBeVisible();
    await expect(page.getByText(/paid 25 USDC: Received and cleared/)).toBeVisible();
  });

  test("another wallet can't pay an invoice billed to the customer", async ({ browser }) => {
    const { link } = await billCustomer(browser, "5");
    const page = await openAs(browser, link, APPROVER);
    await expect(page.getByText("This invoice is billed to 0xFABB…694a. Connect that wallet: money from any other wallet is held for review.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Pay 5 USDC" })).toBeDisabled();
    await expect(page.getByTestId("document").getByText("This invoice has no document.")).toBeVisible();
  });

  test("a document link for another invoice, or a made-up one, is never offered", async ({ browser }) => {
    const first = await billCustomer(browser, "1", pdf("first"));
    const second = await billCustomer(browser, "2", pdf("second"));
    const swapped = `${first.link.split("#")[0]}#${second.link.split("#")[1]}`; // invoice 1's page, invoice 2's file
    const page = await openAs(browser, swapped, CUSTOMER);
    const doc = page.getByTestId("document");
    await expect(doc.getByText("The file doesn't match the document this invoice was created with. Don't rely on it.")).toBeVisible();
    await expect(doc.getByRole("link")).toHaveCount(0);

    const madeUp = await openAs(browser, `${first.link.split("#")[0]}#doc=${"A".repeat(43)}`, CUSTOMER);
    await expect(madeUp.getByTestId("document").getByText("This document link isn't valid. Ask the sender for a new one.")).toBeVisible();
  });
});

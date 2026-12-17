import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { createPublicClient, createTestClient, createWalletClient, erc20Abi, http, parseEther, parseUnits, type Address } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { foundry } from "viem/chains";
import { escrowAbi, escrowAddress, usdcAddress } from "@tpl/shared/generated";

// DeployHub's local config (05b §1.9): operator = Anvil account 5, approver = 6, payee = 10, customer = 12 (holds
// 1,000 USDC but no ETH). Anvil unlocks and funds only accounts 0–9, so the customer pays from a key derived from
// Anvil's public test mnemonic (a well-known test key, never a real one) and gets gas money from Anvil first.
const OPERATOR = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
const APPROVER = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
const PAYEE = "0xBcd4042DE499D14e55001CcbB24a551F3b954096";
const ANVIL_MNEMONIC = "test test test test test test test test test test test junk";
const customer = mnemonicToAccount(ANVIL_MNEMONIC, { addressIndex: 12 });

const transport = http("http://127.0.0.1:8545");
const chain = createPublicClient({ chain: foundry, transport });
const customerWallet = createWalletClient({ chain: foundry, transport, account: customer });
const USDC = usdcAddress[foundry.id];
const ESCROW = escrowAddress[foundry.id];

/** The customer pays an invoice straight to the escrow, as the pay page will (W8): approve, then payInvoice. */
async function pay(invoiceId: bigint, amount: string) {
  const value = parseUnits(amount, 6);
  for (const request of [
    { address: USDC, abi: erc20Abi, functionName: "approve", args: [ESCROW, value] },
    { address: ESCROW, abi: escrowAbi, functionName: "payInvoice", args: [invoiceId, USDC, value] },
  ] as const) {
    const hash = await customerWallet.writeContract(request as Parameters<typeof customerWallet.writeContract>[0]);
    expect((await chain.waitForTransactionReceipt({ hash })).status).toBe("success");
  }
}

async function openAs(browser: Browser, account: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/invoices?as=${account}`);
  await expect(page.getByTestId("e2e-wallet")).toHaveText(new RegExp(`${account.slice(0, 6)}`, "i"));
  return page;
}

const section = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });

/** Fills the form, creates the invoice and returns its id from the confirmation. */
async function createInvoice(page: Page, payer: Address, amount: string): Promise<{ id: bigint; row: Locator }> {
  const form = section(page, "Create an invoice");
  await form.getByLabel("Payer address").fill(payer);
  await form.getByLabel("Amount").fill(amount);
  await form.getByLabel("Token").selectOption({ label: "USDC" });
  await form.getByRole("button", { name: "Create invoice" }).click();
  const done = form.getByText(/^Invoice #\d+ created\.$/);
  await expect(done).toBeVisible({ timeout: 60_000 });
  const id = BigInt(/#(\d+)/.exec((await done.textContent()) ?? "")![1]);
  return { id, row: page.getByTestId(`invoice-${id}`) };
}

test.describe.serial("invoices: create → paid into the escrow → listed with its entries; cancel (W7)", () => {
  test.beforeAll(async () => {
    await createTestClient({ chain: foundry, mode: "anvil", transport }).setBalance({ address: customer.address, value: parseEther("1") });
  });

  test("the operator creates an invoice; the customer pays it; the entry is CLEARED", async ({ browser }) => {
    const page = await openAs(browser, OPERATOR);
    const { id, row } = await createInvoice(page, customer.address, "50");
    await expect(row.getByText("Open", { exact: true })).toBeVisible();
    await expect(row.getByRole("button", { name: "Cancel invoice" })).toBeVisible();

    await pay(id, "50");
    await expect(row.getByText("Paid", { exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(row.getByText("50 USDC of 50 USDC")).toBeVisible();
    await expect(row.getByRole("cell", { name: "CLEARED" })).toBeVisible();
    await expect(row.getByRole("button", { name: "Cancel invoice" })).toHaveCount(0); // paid: the registry would refuse
  });

  test("money from someone other than the invoice's payer is FLAGGED with the reason", async ({ browser }) => {
    const page = await openAs(browser, OPERATOR);
    const { id, row } = await createInvoice(page, PAYEE, "20"); // billed to the payee, paid by the customer
    await pay(id, "20");
    await expect(row.getByRole("cell", { name: "FLAGGED: PAYER_NOT_ALLOWED" })).toBeVisible({ timeout: 30_000 });
    await expect(row.getByText("0 USDC of 20 USDC")).toBeVisible(); // flagged money doesn't count as paid
  });

  test("the issuer cancels an unpaid invoice; others see no cancel button and can't create", async ({ browser }) => {
    const page = await openAs(browser, OPERATOR);
    const { id, row } = await createInvoice(page, customer.address, "10");
    await row.getByRole("button", { name: "Cancel invoice" }).click();
    await expect(row.getByText("Cancelled", { exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(row.getByRole("button", { name: "Cancel invoice" })).toHaveCount(0);

    const other = await openAs(browser, APPROVER);
    await expect(other.getByText("This wallet is not an OPERATOR member, so it can't create invoices.")).toBeVisible();
    await expect(other.getByTestId(`invoice-${id}`)).toBeVisible();
    await expect(other.getByRole("button", { name: "Cancel invoice" })).toHaveCount(0);
  });
});

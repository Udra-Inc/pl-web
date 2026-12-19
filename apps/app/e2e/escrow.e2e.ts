import { expect, test, type Browser, type Page } from "@playwright/test";
import { createPublicClient, createTestClient, createWalletClient, erc20Abi, http, parseEther, parseEventLogs, parseUnits, type Address } from "viem";
import { foundry } from "viem/chains";
import { escrowAbi, escrowAddress, invoiceRegistryAbi, invoiceRegistryAddress, treasurySafeAddress, usdcAddress } from "@tpl/shared/generated";

// W9: maker-checker on the escrow (D57). Two FLAGGED payments are set up straight on the chain (an invoice billed to
// the payee, paid by the customer: PAYER_NOT_ALLOWED); then the screens: approver 1 signs, approver 2 checks and
// submits, and the cleared money moves to the Safe. DeployHub's local roles (05b §1.9): operator = Anvil account 5,
// approvers = 6 and 7, payee = 10, customer = 12 (impersonated in Anvil, like the pay-page test).
const OPERATOR: Address = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
const APPROVER_1: Address = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
const APPROVER_2: Address = "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955";
const PAYEE: Address = "0xBcd4042DE499D14e55001CcbB24a551F3b954096";
const CUSTOMER: Address = "0xFABB0ac9d68B0B445fB7357272Ff202C5651694a";
const SEPOLIA_SELECTOR = 16015286601757825753n; // the hub's CCIP selector, also on the local deploy
const AMOUNT = parseUnits("20", 6);
const ONE_DAY = 86_400n;

const transport = http("http://127.0.0.1:8545");
const chain = createPublicClient({ chain: foundry, transport });
const USDC = usdcAddress[foundry.id];
const ESCROW = escrowAddress[foundry.id];
const SAFE = treasurySafeAddress[foundry.id];

/** An invoice billed to the payee, paid by the customer: the Escrow FLAGS it (PAYER_NOT_ALLOWED). Returns its entry id. */
async function flaggedPayment(): Promise<bigint> {
  const operator = createWalletClient({ chain: foundry, transport, account: OPERATOR });
  const customer = createWalletClient({ chain: foundry, transport, account: CUSTOMER });
  const now = (await chain.getBlock()).timestamp;
  const invoice = { payer: PAYEE, payerChain: SEPOLIA_SELECTOR, dueDate: now + ONE_DAY, needsVerdict: false, token: USDC, amount: AMOUNT, docHash: `0x${"00".repeat(32)}` } as const;
  await chain.waitForTransactionReceipt({
    hash: await operator.writeContract({ address: invoiceRegistryAddress[foundry.id], abi: invoiceRegistryAbi, functionName: "createInvoice", args: [invoice] }),
  });
  const invoiceId = await chain.readContract({ address: invoiceRegistryAddress[foundry.id], abi: invoiceRegistryAbi, functionName: "invoiceCount" });
  await chain.waitForTransactionReceipt({ hash: await customer.writeContract({ address: USDC, abi: erc20Abi, functionName: "approve", args: [ESCROW, AMOUNT] }) });
  const paid = await chain.waitForTransactionReceipt({
    hash: await customer.writeContract({ address: ESCROW, abi: escrowAbi, functionName: "payInvoice", args: [invoiceId, USDC, AMOUNT] }),
  });
  const [recorded] = parseEventLogs({ abi: escrowAbi, eventName: "EntryRecorded", logs: paid.logs });
  return recorded!.args.entryId;
}

async function openAs(browser: Browser, account: Address): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/escrow?as=${account}`);
  await expect(page.getByTestId("e2e-wallet")).toHaveText(new RegExp(account.slice(0, 6), "i"));
  return page;
}

const safeUsdc = () => chain.readContract({ address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [SAFE] });
const entryState = async (entryId: bigint) => (await chain.readContract({ address: ESCROW, abi: escrowAbi, functionName: "getEntry", args: [entryId] })).state;

test.describe.serial("escrow: checker signs, maker submits, cleared money moves to the Safe (W9)", () => {
  test.beforeAll(async () => {
    const anvil = createTestClient({ chain: foundry, mode: "anvil", transport });
    await anvil.impersonateAccount({ address: CUSTOMER });
    await anvil.setBalance({ address: CUSTOMER, value: parseEther("1") });
  });

  test("approver 1 signs a clear; approver 2 checks and submits it; the money moves to the Safe", async ({ browser }) => {
    const entryId = await flaggedPayment();
    const checker = await openAs(browser, APPROVER_1);
    const card = checker.getByTestId(`payment-${entryId}`);
    await expect(card.getByText("FLAGGED: PAYER_NOT_ALLOWED")).toBeVisible();
    await card.getByRole("button", { name: "Sign: clear" }).click();
    await expect(card.getByText("Signed and shared: another approver can now submit it.")).toBeVisible();
    await expect(card.getByText("You signed this decision: another approver must submit it.")).toBeVisible({ timeout: 20_000 });
    await expect(card.getByRole("button", { name: /submit clear/ })).toHaveCount(0); // the checker can't be the maker

    const maker = await openAs(browser, APPROVER_2);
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
    const entryId = await flaggedPayment();
    const checker = await openAs(browser, APPROVER_2);
    const card = checker.getByTestId(`payment-${entryId}`);
    await card.getByLabel(`Reject reason for payment ${entryId}`).fill("wrong_payer");
    await card.getByRole("button", { name: "Sign: reject" }).click();
    await expect(card.getByText("Signed and shared: another approver can now submit it.")).toBeVisible();

    const maker = await openAs(browser, APPROVER_1);
    const makerCard = maker.getByTestId(`payment-${entryId}`);
    await expect(makerCard.getByText(`Reject payment #${entryId} (WRONG_PAYER): the payer may take the money back.`)).toBeVisible({ timeout: 20_000 });
    await makerCard.getByRole("button", { name: "I checked it: submit reject" }).click();
    await expect(makerCard).toHaveCount(0, { timeout: 30_000 });
    expect(await entryState(entryId)).toBe(4); // REJECTED: the payer claims it back (W10)
  });

  test("the operator (the invoices' issuer, not an approver) can't decide", async ({ browser }) => {
    const entryId = await flaggedPayment();
    const page = await openAs(browser, OPERATOR);
    const card = page.getByTestId(`payment-${entryId}`);
    await expect(card.getByText("This wallet is not an APPROVER member. The invoice's issuer can't decide on its payments.")).toBeVisible();
    await expect(card.getByRole("button", { name: "Sign: clear" })).toHaveCount(0);
  });
});

import { createPublicClient, createTestClient, createWalletClient, erc20Abi, http, parseEther, parseEventLogs, parseUnits, stringToHex, type Address } from "viem";
import { foundry } from "viem/chains";
import { escrowAbi, escrowAddress, invoiceRegistryAbi, invoiceRegistryAddress, treasurySafeAddress, usdcAddress } from "@tpl/shared/generated";
import { DECISION_ACTIONS, decisionTypedData, type Decision } from "../src/lib/decision";

// Set-up straight on the local chain for the escrow tests (W9, W10): faster than the screens, which the tests drive
// for the part under test. DeployHub's local roles (05b §1.9): operator = Anvil account 5, approvers = 6 and 7,
// payee = 10, customer = 12 (impersonated in Anvil: Anvil unlocks only 0–9).
export const OPERATOR: Address = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
export const APPROVER_1: Address = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
export const APPROVER_2: Address = "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955";
export const PAYEE: Address = "0xBcd4042DE499D14e55001CcbB24a551F3b954096";
export const CUSTOMER: Address = "0xFABB0ac9d68B0B445fB7357272Ff202C5651694a";
export const AMOUNT = parseUnits("20", 6); // USDC
const SEPOLIA_SELECTOR = 16015286601757825753n; // the hub's CCIP selector, also on the local deploy
const ONE_DAY = 86_400n;
const LOCAL_CHAIN_ID = 31337;

const transport = http("http://127.0.0.1:8545");
export const chain = createPublicClient({ chain: foundry, transport });
export const USDC = usdcAddress[foundry.id];
export const ESCROW = escrowAddress[foundry.id];
export const SAFE = treasurySafeAddress[foundry.id];
const wallet = (account: Address) => createWalletClient({ chain: foundry, transport, account });

/** Lets the test wallet send as the customer, with gas money. */
export async function impersonateCustomer() {
  const anvil = createTestClient({ chain: foundry, mode: "anvil", transport });
  await anvil.impersonateAccount({ address: CUSTOMER });
  await anvil.setBalance({ address: CUSTOMER, value: parseEther("1") });
}

/** An invoice billed to the payee, paid by the customer: the Escrow FLAGS it (PAYER_NOT_ALLOWED). */
export async function flaggedPayment(): Promise<{ entryId: bigint; invoiceId: bigint }> {
  const now = (await chain.getBlock()).timestamp;
  const invoice = { payer: PAYEE, payerChain: SEPOLIA_SELECTOR, dueDate: now + ONE_DAY, needsVerdict: false, token: USDC, amount: AMOUNT, docHash: `0x${"00".repeat(32)}` } as const;
  const registry = { address: invoiceRegistryAddress[foundry.id], abi: invoiceRegistryAbi } as const;
  await chain.waitForTransactionReceipt({ hash: await wallet(OPERATOR).writeContract({ ...registry, functionName: "createInvoice", args: [invoice] }) });
  const invoiceId = await chain.readContract({ ...registry, functionName: "invoiceCount" });
  const customer = wallet(CUSTOMER);
  await chain.waitForTransactionReceipt({ hash: await customer.writeContract({ address: USDC, abi: erc20Abi, functionName: "approve", args: [ESCROW, AMOUNT] }) });
  const paid = await chain.waitForTransactionReceipt({
    hash: await customer.writeContract({ address: ESCROW, abi: escrowAbi, functionName: "payInvoice", args: [invoiceId, USDC, AMOUNT] }),
  });
  const [recorded] = parseEventLogs({ abi: escrowAbi, eventName: "EntryRecorded", logs: paid.logs });
  return { entryId: recorded!.args.entryId, invoiceId };
}

/** A FLAGGED payment rejected by maker-checker straight on the chain (approver 1 signs, approver 2 submits). */
export async function rejectedPayment(reason = "WRONG_PAYER"): Promise<{ entryId: bigint; invoiceId: bigint }> {
  const payment = await flaggedPayment();
  const now = (await chain.getBlock()).timestamp;
  const decision: Decision = {
    entryId: payment.entryId,
    action: "REJECT",
    detail: stringToHex(reason, { size: 32 }),
    checker: APPROVER_1,
    nonce: BigInt(Date.now()),
    deadline: now + ONE_DAY,
  };
  const signature = await wallet(APPROVER_1).signTypedData(decisionTypedData(ESCROW, LOCAL_CHAIN_ID, decision));
  const onChain = { ...decision, action: DECISION_ACTIONS.indexOf(decision.action) };
  await chain.waitForTransactionReceipt({
    hash: await wallet(APPROVER_2).writeContract({ address: ESCROW, abi: escrowAbi, functionName: "reject", args: [onChain, signature] }),
  });
  return payment;
}

export const usdcBalance = (account: Address) => chain.readContract({ address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [account] });
export const entryState = async (entryId: bigint) => (await chain.readContract({ address: ESCROW, abi: escrowAbi, functionName: "getEntry", args: [entryId] })).state;

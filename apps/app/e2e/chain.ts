import { createPublicClient, createTestClient, createWalletClient, erc20Abi, http, parseEther, parseEventLogs, parseUnits, stringToHex, type Address, type Hex } from "viem";
import { foundry } from "viem/chains";
import {
  ccipAdapterAbi,
  ccipAdapterAddress,
  escrowAbi,
  escrowAddress,
  invoiceRegistryAbi,
  invoiceRegistryAddress,
  spokeGatewayAbi,
  spokeGatewayAddress,
  treasurySafeAddress,
  usdcAddress,
} from "@tpl/shared/generated";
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
const BASE_SELECTOR = 10344971235874465080n;
const ONE_DAY = 86_400n;
const LOCAL_CHAIN_ID = 31337;

const transport = http("http://127.0.0.1:8545");
export const chain = createPublicClient({ chain: foundry, transport });
export const USDC = usdcAddress[foundry.id];
export const ESCROW = escrowAddress[foundry.id];
export const SAFE = treasurySafeAddress[foundry.id];
const SPOKE = { address: spokeGatewayAddress[foundry.id], abi: spokeGatewayAbi } as const;
const REGISTRY = { address: invoiceRegistryAddress[foundry.id], abi: invoiceRegistryAbi } as const;
const testClient = createTestClient({ chain: foundry, mode: "anvil", transport });
const wallet = (account: Address) => createWalletClient({ chain: foundry, transport, account });

/** Lets the test wallet send as the customer, with gas money. */
export async function impersonateCustomer() {
  await testClient.impersonateAccount({ address: CUSTOMER });
  await testClient.setBalance({ address: CUSTOMER, value: parseEther("1") });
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
  await rejectEntry(payment.entryId, reason);
  return payment;
}

export async function rejectEntry(entryId: bigint, reason: string): Promise<void> {
  const now = (await chain.getBlock()).timestamp;
  const decision: Decision = {
    entryId,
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
}

// ---------- payments from Base (W11b): one Anvil plays both chains, through the contracts repo's loopback CCIP router ----------

/** An invoice to be paid from Base, billed to `payer`. */
export async function baseInvoice(payer: Address, amount = AMOUNT): Promise<bigint> {
  const now = (await chain.getBlock()).timestamp;
  const invoice = { payer, payerChain: BASE_SELECTOR, dueDate: now + ONE_DAY, needsVerdict: false, token: USDC, amount, docHash: `0x${"00".repeat(32)}` } as const;
  await chain.waitForTransactionReceipt({ hash: await wallet(OPERATOR).writeContract({ ...REGISTRY, functionName: "createInvoice", args: [invoice] }) });
  return chain.readContract({ ...REGISTRY, functionName: "invoiceCount" });
}

/** The customer lets the gateway on Base take `amount`. */
export async function approveGateway(amount: bigint): Promise<void> {
  const hash = await wallet(CUSTOMER).writeContract({ address: USDC, abi: erc20Abi, functionName: "approve", args: [SPOKE.address, amount] });
  await chain.waitForTransactionReceipt({ hash });
}

/** The customer pays from Base without the screens. Returns the CCIP message id; it has arrived unless it failed. */
export async function payFromBase(invoiceId: bigint, amount = AMOUNT): Promise<Hex> {
  await approveGateway(amount);
  const value = await chain.readContract({ ...SPOKE, functionName: "quotePayInvoice", args: [invoiceId, CUSTOMER, USDC, amount] });
  const receipt = await chain.waitForTransactionReceipt({
    hash: await wallet(CUSTOMER).writeContract({ ...SPOKE, functionName: "payInvoice", args: [invoiceId, USDC, amount], value }),
  });
  const [sent] = parseEventLogs({ abi: spokeGatewayAbi, eventName: "InvoicePaymentSent", logs: receipt.logs });
  return sent!.args.messageId;
}

/**
 * A payment that left Base and is stuck: the Escrow is broken (code that always reverts) while the message is delivered,
 * so the delivery fails and the tokens wait in the router, as on real CCIP. Then the Escrow is put back.
 */
export async function stuckPaymentFromBase(invoiceId: bigint): Promise<Hex> {
  const code = await chain.getCode({ address: ESCROW });
  await testClient.setCode({ address: ESCROW, bytecode: "0x5f5ffd" });
  try {
    return await payFromBase(invoiceId);
  } finally {
    await testClient.setCode({ address: ESCROW, bytecode: code! });
  }
}

/** CCIP's manual execution: deliver a failed message again. */
export async function deliverAgain(messageId: Hex): Promise<void> {
  const router = await chain.readContract({ address: ccipAdapterAddress[foundry.id], abi: ccipAdapterAbi, functionName: "getRouter" });
  await chain.waitForTransactionReceipt({
    hash: await wallet(OPERATOR).writeContract({
      address: router,
      abi: [{ type: "function", name: "manuallyExecute", stateMutability: "nonpayable", inputs: [{ name: "messageId", type: "bytes32" }, { name: "gasLimitOverride", type: "uint256" }], outputs: [] }],
      functionName: "manuallyExecute",
      args: [messageId, 0n],
    }),
  });
}

export const newestEntry = () => chain.readContract({ address: ESCROW, abi: escrowAbi, functionName: "entryCount" });

export const usdcBalance = (account: Address) => chain.readContract({ address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [account] });
export const entryState = async (entryId: bigint) => (await chain.readContract({ address: ESCROW, abi: escrowAbi, functionName: "getEntry", args: [entryId] })).state;

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "@wagmi/cli";
import { foundry } from "@wagmi/cli/plugins";
import { erc20Abi, type Address } from "viem";

// Generates packages/shared/src/generated.ts (typed ABIs + addresses) from a local tpl-contracts checkout (W1, D25).
// Run `npm run generate` after `forge build` there; the output is committed, so CI never needs the contracts repo.
// Run from packages/shared (`npm run generate` at the root): the default is a tpl-contracts checkout next to tpl-web.
const CONTRACTS_DIR = process.env.CONTRACTS_DIR ?? "../../../tpl-contracts";
const SEPOLIA = 11155111;
const BASE_SEPOLIA = 84532; // the spoke (C71)
const ANVIL = 31337; // local deploy of the same script (W4: local spin-up + Playwright); addresses are deterministic

type Deployment = Record<string, unknown> & {
  engine: Address;
  paymentModule: Address;
  guard: Address;
  registry: Address;
  escrow: Address;
  safe: Address;
  usdc: Address;
  weth: Address;
  ccipBnm: Address;
  ccipAdapter: Address;
};
type SpokeDeployment = { spokeGateway: Address; usdc: Address; ccipBnm: Address };

function readDeployment<T>(chainId: number): T {
  const file = join(CONTRACTS_DIR, "deployments", `${chainId}.json`);
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    throw new Error(
      chainId === ANVIL
        ? `${file} is missing: run script/deploy-check.sh in tpl-contracts first (it writes the local deployment)`
        : `${file} is missing`,
    );
  }
}
const sepolia = readDeployment<Deployment>(SEPOLIA);
const baseSepolia = readDeployment<SpokeDeployment>(BASE_SEPOLIA);
const anvil = readDeployment<Deployment & SpokeDeployment>(ANVIL); // one Anvil plays both chains
/** `{ 11155111: '0x…', 31337: '0x…' }` for one deployment key. */
const both = (key: keyof Deployment) => ({ [SEPOLIA]: sepolia[key] as Address, [ANVIL]: anvil[key] as Address });

// First block of the hub deploy, from forge's broadcast record: event queries (payees, W2) start here, not at 0.
type Broadcast = { receipts: { blockNumber: string }[] };
const broadcast = JSON.parse(
  readFileSync(join(CONTRACTS_DIR, "broadcast", "DeployHub.s.sol", `${SEPOLIA}`, "run-latest.json"), "utf8"),
) as Broadcast;
const sepoliaDeployBlock = broadcast.receipts.map((r) => BigInt(r.blockNumber)).reduce((a, b) => (b < a ? b : a));

export default defineConfig({
  out: "src/generated.ts",
  contracts: [
    { name: "Usdc", abi: erc20Abi, address: { ...both("usdc"), [BASE_SEPOLIA]: baseSepolia.usdc } },
    { name: "Weth", abi: erc20Abi, address: both("weth") },
    { name: "CcipBnm", abi: erc20Abi, address: { ...both("ccipBnm"), [BASE_SEPOLIA]: baseSepolia.ccipBnm } },
  ],
  plugins: [
    foundry({
      project: CONTRACTS_DIR,
      forge: { build: false }, // contracts are compiled separately in tpl-contracts, avoiding dependencies on Forge when generating the web app types
      include: [
        "PolicyEngine.sol/**",
        "PaymentModule.sol/**",
        "PolicyGuard.sol/**",
        "InvoiceRegistry.sol/**",
        "Escrow.sol/**",
        "CcipAdapter.sol/**",
        "SpokeGateway.sol/**",
      ],
      deployments: { // Maps contract names to deployed addresses
        PolicyEngine: both("engine"), // the proxy: the engine's ABI at the proxy's address
        PaymentModule: both("paymentModule"),
        PolicyGuard: both("guard"),
        InvoiceRegistry: both("registry"),
        Escrow: both("escrow"),
        CcipAdapter: both("ccipAdapter"),
        SpokeGateway: { [BASE_SEPOLIA]: baseSepolia.spokeGateway, [ANVIL]: anvil.spokeGateway },
      },
    }),
    {
      // The treasury Safe has no ABI of ours; the app only needs its address. Plus the deploy block (see above).
      name: "treasury",
      run: () => ({
        content: [
          `export const treasurySafeAddress = { ${SEPOLIA}: '${sepolia.safe}', ${ANVIL}: '${anvil.safe}' } as const`,
          // a fresh Anvil starts at block 0
          `export const deployBlock = { ${SEPOLIA}: ${sepoliaDeployBlock}n, ${ANVIL}: 0n } as const`,
        ].join("\n\n"),
      }),
    },
  ],
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "@wagmi/cli";
import { foundry } from "@wagmi/cli/plugins";
import { erc20Abi, type Address } from "viem";

// Generates src/contracts/generated.ts (typed ABIs + addresses) from a local tpl-contracts checkout (W1, D25).
// Run `npm run generate` after `forge build` there; the output is committed, so CI never needs the contracts repo.
const CONTRACTS_DIR = process.env.CONTRACTS_DIR ?? "../tpl-contracts";
const SEPOLIA = 11155111;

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
};

const sepolia = JSON.parse(
  readFileSync(join(CONTRACTS_DIR, "deployments", `${SEPOLIA}.json`), "utf8"),
) as Deployment;

// First block of the hub deploy, from forge's broadcast record: event queries (payees, W2) start here, not at 0.
type Broadcast = { receipts: { blockNumber: string }[] };
const broadcast = JSON.parse(
  readFileSync(join(CONTRACTS_DIR, "broadcast", "DeployHub.s.sol", `${SEPOLIA}`, "run-latest.json"), "utf8"),
) as Broadcast;
const sepoliaDeployBlock = broadcast.receipts.map((r) => BigInt(r.blockNumber)).reduce((a, b) => (b < a ? b : a));

export default defineConfig({
  out: "src/contracts/generated.ts",
  contracts: [
    { name: "Usdc", abi: erc20Abi, address: { [SEPOLIA]: sepolia.usdc } },
    { name: "Weth", abi: erc20Abi, address: { [SEPOLIA]: sepolia.weth } },
    { name: "CcipBnm", abi: erc20Abi, address: { [SEPOLIA]: sepolia.ccipBnm } },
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
      ],
      deployments: { // Maps contract names to deployed addresses
        PolicyEngine: { [SEPOLIA]: sepolia.engine }, // the proxy: the engine's ABI at the proxy's address
        PaymentModule: { [SEPOLIA]: sepolia.paymentModule },
        PolicyGuard: { [SEPOLIA]: sepolia.guard },
        InvoiceRegistry: { [SEPOLIA]: sepolia.registry },
        Escrow: { [SEPOLIA]: sepolia.escrow },
      },
    }),
    {
      // The treasury Safe has no ABI of ours; the app only needs its address. Plus the deploy block (see above).
      name: "treasury",
      run: () => ({
        content: [
          `export const treasurySafeAddress = { ${SEPOLIA}: '${sepolia.safe}' } as const`,
          `export const deployBlock = { ${SEPOLIA}: ${sepoliaDeployBlock}n } as const`,
        ].join("\n\n"),
      }),
    },
  ],
});

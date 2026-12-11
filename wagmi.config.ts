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
      forge: { build: false }, // build in tpl-contracts first; keeps this step independent of the local forge version
      include: [
        "PolicyEngine.sol/**",
        "PaymentModule.sol/**",
        "PolicyGuard.sol/**",
        "InvoiceRegistry.sol/**",
        "Escrow.sol/**",
      ],
      deployments: {
        PolicyEngine: { [SEPOLIA]: sepolia.engine }, // the proxy: the engine's ABI at the proxy's address
        PaymentModule: { [SEPOLIA]: sepolia.paymentModule },
        PolicyGuard: { [SEPOLIA]: sepolia.guard },
        InvoiceRegistry: { [SEPOLIA]: sepolia.registry },
        Escrow: { [SEPOLIA]: sepolia.escrow },
      },
    }),
    {
      // The treasury Safe has no ABI of ours; the app only needs its address.
      name: "treasury",
      run: () => ({
        content: `export const treasurySafeAddress = { ${SEPOLIA}: '${sepolia.safe}' } as const`,
      }),
    },
  ],
});

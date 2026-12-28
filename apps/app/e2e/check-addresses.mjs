// W4: the local deploy must land where the web app expects it (addresses are deterministic for a given contracts
// commit). If not, regenerate: `forge build` + `script/deploy-check.sh` in tpl-contracts, then `npm run generate` here.
import { readFileSync } from "node:fs";

const [deploymentFile, generatedFile] = process.argv.slice(2);
const deployment = JSON.parse(readFileSync(deploymentFile, "utf8"));
const generated = readFileSync(generatedFile, "utf8");
const expected = {
  policyEngineAddress: deployment.engine,
  paymentModuleAddress: deployment.paymentModule,
  invoiceRegistryAddress: deployment.registry,
  escrowAddress: deployment.escrow,
  ccipAdapterAddress: deployment.ccipAdapter,
  spokeGatewayAddress: deployment.spokeGateway,
  usdcAddress: deployment.usdc,
  treasurySafeAddress: deployment.safe,
};
const stale = Object.entries(expected).filter(([name, address]) => {
  const block = generated.match(new RegExp(`export const ${name} = \\{([^}]*)\\}`))?.[1] ?? "";
  const local = block.match(/31337: '(0x[0-9a-fA-F]{40})'/)?.[1];
  return local?.toLowerCase() !== String(address).toLowerCase();
});
if (stale.length > 0) {
  console.error(`check-addresses: generated.ts has other local addresses for ${stale.map(([n]) => n).join(", ")}.`);
  console.error("Run script/deploy-check.sh in tpl-contracts, then `npm run generate` here, and commit the result.");
  process.exit(1);
}
console.log("check-addresses: OK");

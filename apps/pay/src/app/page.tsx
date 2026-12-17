import { HUB_CHAIN, HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortAddress } from "@tpl/shared/format";
import { escrowAddress } from "@tpl/shared/generated";

export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-4 p-6">
      <h1 className="text-xl font-semibold">Pay an invoice</h1>
      <p className="text-sm opacity-80">
        Invoice payment links open here. Paying goes straight to the treasury&apos;s escrow contract (
        <span className="font-mono">{shortAddress(escrowAddress[HUB_CHAIN_ID])}</span> on {HUB_CHAIN === "anvil" ? "a local chain" : "Sepolia"}
        ), which checks the payer and holds the money until it is cleared.
      </p>
      <p className="text-sm opacity-60">Coming with W8: open an invoice link, connect a wallet and pay with USDC.</p>
    </main>
  );
}

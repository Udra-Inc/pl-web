import { HUB_CHAIN, HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortAddress } from "@tpl/shared/format";
import { escrowAddress } from "@tpl/shared/generated";

/** The pay app's front page (W8): pay links go straight to /invoice/<number>; this form is for a typed number. */
export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-4 p-6">
      <h1 className="text-xl font-semibold">Pay an invoice</h1>
      <p className="text-sm opacity-80">
        Paying goes straight to the treasury&apos;s escrow contract (
        <span className="font-mono">{shortAddress(escrowAddress[HUB_CHAIN_ID])}</span> on {HUB_CHAIN === "anvil" ? "a local chain" : "Sepolia"}
        ), which checks the payer and holds the money until it is cleared. Open the pay link you were sent, or enter the
        invoice number:
      </p>
      <form action="/invoice" className="flex gap-2 text-sm">
        <input
          className="rounded-md border border-black/15 p-2 dark:border-white/20"
          name="id"
          inputMode="numeric"
          pattern="[1-9][0-9]*"
          placeholder="Invoice number"
          aria-label="Invoice number"
          required
        />
        <button className="rounded-md bg-foreground px-4 py-2 font-medium text-background">Open</button>
      </form>
      <p className="text-sm opacity-80">
        Paid and had a payment rejected? <a className="underline" href="/refunds">Take your money back</a>.
      </p>
    </main>
  );
}

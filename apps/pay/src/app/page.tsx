import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Cat } from "@tpl/ui/atoms/Cat";
import { HUB_CHAIN, HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { escrowAddress } from "@tpl/shared/generated";

/** The pay app's front page (W8): pay links go straight to /invoice/<number>; this form is for a typed number. */
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 pt-6 pb-16">
      <section className="panel with-cat relative gap-5 p-8">
        <Cat />
        <h1 className="text-3xl font-semibold tracking-tight">Find your invoice</h1>
        <p className="text-sm text-muted-foreground">
          Paying goes straight to the treasury&apos;s escrow contract (<span className="font-mono">
            <AddressLink address={escrowAddress[HUB_CHAIN_ID]} />
          </span>{" "}
          on {HUB_CHAIN === "anvil" ? "a local chain" : "Sepolia"}
          ), which checks the payer and holds the money until it is cleared. Open the pay link you were sent, or enter the invoice number:
        </p>
        <form action="/invoice" className="flex gap-2 text-sm">
          <input
            className="field"
            name="id"
            inputMode="numeric"
            pattern="[1-9][0-9]*"
            placeholder="Invoice number"
            aria-label="Invoice number"
            required
          />
          <button className="btn">Open</button>
        </form>
        <p className="text-sm text-muted-foreground">
          Paid and had a payment rejected?{" "}
          <a className="link" href="/refunds">
            Take your money back
          </a>
          .
        </p>
      </section>
    </main>
  );
}

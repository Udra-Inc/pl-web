import { ConnectButton } from "@/components/ConnectButton";
import { TreasuryOverview } from "@/components/TreasuryOverview";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Treasury Policy Layer</h1>
        <ConnectButton />
      </header>
      <section className="rounded-lg border border-black/10 p-6 dark:border-white/15">
        <h2 className="mb-4 font-medium">Treasury (Sepolia)</h2>
        <TreasuryOverview />
      </section>
    </main>
  );
}

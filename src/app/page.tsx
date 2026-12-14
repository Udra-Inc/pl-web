import { BudgetsCard } from "@/components/BudgetsCard";
import { ConnectButton } from "@/components/ConnectButton";
import { LimitsCard } from "@/components/LimitsCard";
import { PausesCard } from "@/components/PausesCard";
import { PayeesCard } from "@/components/PayeesCard";
import { PricesCard } from "@/components/PricesCard";
import { TreasuryOverview } from "@/components/TreasuryOverview";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Treasury Policy Layer</h1>
        <ConnectButton />
      </header>
      <section className="rounded-lg border border-black/10 p-6 dark:border-white/15">
        <h2 className="mb-4 font-medium">Treasury (Sepolia)</h2>
        <TreasuryOverview />
      </section>
      <LimitsCard />
      <BudgetsCard />
      <PricesCard />
      <PausesCard />
      <PayeesCard />
    </main>
  );
}

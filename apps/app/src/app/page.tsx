import { LimitsCard } from "@/components/LimitsCard";
import { PayeesCard } from "@/components/PayeesCard";
import { PricesCard } from "@/components/PricesCard";
import { Page } from "@/components/shell/Page";
import { TreasuryOverview } from "@/components/TreasuryOverview";

export default function Home() {
  return (
    <Page title="Dashboard">
      <TreasuryOverview />
      <div className="grid gap-9 md:grid-cols-3">
        <LimitsCard />
        <PayeesCard />
        <PricesCard />
      </div>
    </Page>
  );
}

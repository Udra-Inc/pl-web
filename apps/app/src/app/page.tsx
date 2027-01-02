import { LimitsCard } from "@/components/dashboard/LimitsCard";
import { PayeesCard } from "@/components/dashboard/PayeesCard";
import { PricesCard } from "@/components/dashboard/PricesCard";
import { TreasuryOverview } from "@/components/dashboard/TreasuryOverview";
import { Page } from "@/components/shell/Page";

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

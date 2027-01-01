import type { Metadata } from "next";

import { EscrowWorkspace } from "@/components/escrow/EscrowWorkspace";
import { Page } from "@/components/shell/Page";

export const metadata: Metadata = { title: "Escrow" };

export default function EscrowPage() {
  return (
    <Page membersOnly title="Escrow">
      <EscrowWorkspace />
    </Page>
  );
}

"use client";

import { formatUnits } from "viem";
import { usePayouts, type SentPayout } from "@/hooks/usePayouts";
import type { PayoutStage } from "@/lib/payouts";
import { ccipMessage, explorerTx, spokeExplorerTx } from "@tpl/shared/contracts";
import { reasonLabel, SPOKE_SELECTOR } from "@tpl/shared/policy";
import { tokenByAddress } from "@tpl/shared/tokens";
import { shortReason } from "@tpl/shared/errors";
import { ErrorText } from "@tpl/ui/atoms/ErrorText";
import { ExternalLink } from "@tpl/ui/atoms/ExternalLink";
import { Loading } from "@tpl/ui/atoms/Loading";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Quiet } from "@tpl/ui/molecules/Section";

const STAGE_LABEL: Record<PayoutStage, string> = { SENT: "Sent", IN_TRANSIT: "In transit", HELD: "Held on Base", DELIVERED: "Delivered" };
const STAGE_STYLE: Record<PayoutStage, string> = { SENT: "", IN_TRANSIT: "", HELD: "text-warning", DELIVERED: "text-success" };

/** Where each payout to Base is (W11c), read from both chains: any browser shows the same, whoever executed it. */
export function PayoutsCard() {
  const payouts = usePayouts();
  return (
    <Quiet title="Payments to Base Sepolia" note="last 24 hours">
      {payouts.isPending && <Loading label="Reading Sepolia and Base Sepolia…" />}
      {payouts.error && <ErrorText className="text-sm">Could not follow the payments: {shortReason(payouts.error)}</ErrorText>}
      {payouts.data?.length === 0 && <p className="text-sm text-muted-foreground">None sent.</p>}
      {payouts.data && payouts.data.length > 0 && (
        <ul className="grid gap-3 text-sm">
          {payouts.data.map((payout) => (
            <PayoutRow key={payout.messageId} payout={payout} />
          ))}
        </ul>
      )}
    </Quiet>
  );
}

function PayoutRow({ payout }: { payout: SentPayout }) {
  const { messageId, payee, token: address, amount, tx, sentAt, stage, landing } = payout;
  const token = tokenByAddress(address);
  const links = [
    { label: "Sent on Sepolia", href: explorerTx(tx) },
    { label: "Follow on CCIP", href: ccipMessage(messageId) },
    { label: "Arrived on Base", href: landing && spokeExplorerTx(landing.tx) },
  ];
  return (
    <li data-testid={`payout-${messageId}`} className="row-item grid gap-1">
      <p>
        {token ? `${formatUnits(amount, token.decimals)} ${token.symbol}` : address} to{" "}
        <span className="font-mono">
          <AddressLink address={payee} chain={SPOKE_SELECTOR} />
        </span>{" "}
        · <strong className={STAGE_STYLE[stage]}>{STAGE_LABEL[stage]}</strong>
      </p>
      <p className="text-xs text-muted-foreground">
        {new Date(Number(sentAt) * 1000).toLocaleString()} · {explain(payout)}
      </p>
      <p className="flex flex-wrap gap-3 text-xs">
        {links.map(({ label, href }) => (
          <ExternalLink key={label} href={href}>
            {label}
          </ExternalLink>
        ))}
      </p>
    </li>
  );
}

function explain({ stage, landing }: SentPayout): string {
  if (stage === "SENT") return "It has left the Safe. CCIP picks it up once its Sepolia block is final, about 15 minutes.";
  if (stage === "IN_TRANSIT") return "Final on Sepolia; CCIP is delivering it to Base.";
  if (stage === "HELD" && landing?.kind === "held") {
    return `The gateway on Base keeps it for now (${reasonLabel(landing.reason)}, held delivery #${landing.heldId}). Anyone can release it there once the reason is gone.`;
  }
  return "The payee has the money.";
}

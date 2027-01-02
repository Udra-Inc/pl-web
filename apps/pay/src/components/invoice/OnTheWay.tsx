import type { SentPayment } from "@/lib/crossChain";
import { ccipMessage } from "@tpl/shared/contracts";
import { formatToken } from "@tpl/shared/format";
import type { Token } from "@tpl/shared/tokens";

import { ExternalLink } from "@tpl/ui/atoms";

/** Payments that left Base and are still travelling: shown to anyone who opens the invoice, so nobody pays it twice. */
export function OnTheWay({ payments, token }: { payments: SentPayment[]; token: Token }) {
  if (payments.length === 0) return null;
  return (
    <section className="grid gap-2 rounded-lg bg-warning-soft p-4" data-testid="on-the-way">
      <h2 className="font-semibold">On its way from Base</h2>
      <ul className="grid gap-1">
        {payments.map((payment) => (
          <li key={payment.messageId}>
            {formatToken(payment.amount, token.decimals)} {token.symbol} left Base Sepolia.{" "}
            <ExternalLink href={ccipMessage(payment.messageId)}>Follow it</ExternalLink>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground">
        It often takes 15 to 30 minutes to reach the treasury. This page updates by itself; you can also close it, the payment carries on.
      </p>
    </section>
  );
}

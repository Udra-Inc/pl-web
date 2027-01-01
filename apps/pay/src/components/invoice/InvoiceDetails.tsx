"use client";

import { useState } from "react";
import { zeroAddress } from "viem";

import { ESCROW } from "@/hooks/useInvoice";
import { useOnTheWay } from "@/hooks/useSpokePayment";

import { totalAmount } from "@/lib/crossChain";
import { checkPayment, entryMessage, invoiceProblem, payRoute, payToken, remaining } from "@/lib/pay";
import { formatDay, formatToken } from "@tpl/shared/format";
import { type Entry, type Invoice, invoiceLabel } from "@tpl/shared/invoices";
import { chainName } from "@tpl/shared/policy";
import { formatMoney, tokenByAddress } from "@tpl/shared/tokens";

import { DocumentPanel } from "@/components/invoice/DocumentPanel";
import { OnTheWay } from "@/components/invoice/OnTheWay";
import { type Paid, PaidNotice, PayForm } from "@/components/invoice/PayForm";
import { PayFromBase } from "@/components/invoice/PayFromBase";
import { ClaimRefund } from "@/components/refunds/ClaimRefund";
import { Amount, Tag } from "@tpl/ui/atoms";
import { AddressLink } from "@tpl/ui/molecules/AddressLink";
import { Row, Rows } from "@tpl/ui/molecules/Rows";
import { Half, SplitPanel } from "@tpl/ui/molecules/SplitPanel";

/** The invoice itself: what is left and the form to pay it, its details and document, and the payments so far. */
export function InvoiceDetails({
  invoice,
  entries,
  now,
  docToken,
  payer,
  allowance,
  onPaid,
}: {
  invoice: Invoice;
  entries: Entry[];
  now: bigint;
  docToken: string | undefined;
  payer: Parameters<typeof checkPayment>[2];
  allowance: bigint | undefined;
  onPaid: () => void;
}) {
  const token = tokenByAddress(invoice.token);
  const problem = invoiceProblem(invoice);
  const fromBase = payRoute(invoice) === "spoke";
  const tokenToPay = payToken(invoice);
  const travelling = useOnTheWay(invoice.id, fromBase && problem === null);
  // Kept here, not in the form: a payment that completes the invoice removes the form ("paid in full").
  const [paid, setPaid] = useState<Paid | null>(null);
  const label = invoiceLabel(invoice, now);
  const plain = (amount: bigint) => (token ? formatToken(amount, token.decimals) : amount.toString());
  const money = (amount: bigint) => formatMoney(amount, invoice.token);

  if (invoice.status === 0) return <p className="text-sm">{problem}</p>;
  return (
    <>
      <SplitPanel>
        <Half className="text-sm">
          <p className="flex items-center gap-3 text-base text-muted-foreground">
            {problem ? "Invoice total" : "Left to pay"}
            <Tag tone={label === "Paid" ? "ok" : "plain"} data-testid="invoice-status">
              {label}
            </Tag>
          </p>
          <Amount value={plain(problem ? invoice.amount : remaining(invoice))} unit={token?.symbol ?? "units"} />
          {paid && <PaidNotice paid={paid} />}
          {fromBase && tokenToPay && problem === null && <OnTheWay payments={travelling.payments ?? []} token={tokenToPay} />}
          {problem ? (
            <p>{problem}</p>
          ) : fromBase ? (
            tokenToPay &&
            (travelling.payments ? (
              <PayFromBase
                invoice={invoice}
                token={tokenToPay}
                now={now}
                payer={{ ...payer, onTheWay: totalAmount(travelling.payments) }}
                allowance={allowance}
                onSent={() => {
                  void travelling.refresh();
                  onPaid();
                }}
              />
            ) : (
              // Paying without knowing what is already travelling could pay the invoice twice, so the form waits.
              <p className={travelling.error ? "text-destructive" : "text-muted-foreground"}>
                {travelling.error
                  ? "Couldn't check whether a payment is already on its way from Base, so paying is off for now. Trying again…"
                  : "Checking for payments already on their way from Base…"}
              </p>
            ))
          ) : (
            token && (
              <PayForm
                invoice={invoice}
                token={token}
                now={now}
                payer={payer}
                allowance={allowance}
                onPaid={(result) => {
                  setPaid(result);
                  onPaid();
                }}
              />
            )
          )}
        </Half>
        <Half className="text-sm">
          <Rows className="lg:pt-6">
            <Row label="Paid so far" muted>
              {money(invoice.paid)} of {money(invoice.amount)}
            </Row>
            <Row label="Due" muted>
              {formatDay(invoice.dueDate)} (UTC)
            </Row>
            <Row label="Billed to" muted className="text-right">
              {invoice.payer === zeroAddress ? (
                "any payer the treasury has approved"
              ) : (
                <AddressLink address={invoice.payer} chain={invoice.payerChain} />
              )}{" "}
              on {chainName(invoice.payerChain)}
            </Row>
            <Row label="Paid into" muted className="text-right">
              the treasury&apos;s escrow <AddressLink address={ESCROW.address} />
            </Row>
          </Rows>
          <DocumentPanel invoiceId={invoice.id} docHash={invoice.docHash} token={docToken} />
        </Half>
      </SplitPanel>
      {entries.length > 0 && (
        <section className="grid gap-3 text-sm">
          <h2 className="text-base text-muted-foreground">Payments on this invoice</h2>
          <ul className="rows">
            {entries.map((entry) => (
              <li key={entry.id.toString()} className="flex-wrap" data-testid={`entry-${entry.id}`}>
                <span>
                  <span className="font-mono">
                    <AddressLink address={entry.payer} chain={entry.sourceChain} />
                  </span>{" "}
                  paid {money(entry.amount)}: {entryMessage(entry)}
                </span>{" "}
                <ClaimRefund entry={entry} onClaimed={onPaid} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

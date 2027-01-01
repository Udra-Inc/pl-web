"use client";

import { useSyncExternalStore } from "react";
import { useConnection } from "wagmi";

import { useInvoice } from "@/hooks/useInvoice";

import { docTokenFromHash, parseInvoiceId, payRoute } from "@/lib/pay";
import { HUB_CHAIN_ID, SPOKE_CHAIN_ID } from "@tpl/shared/contracts";

import { InvoiceDetails } from "@/components/invoice/InvoiceDetails";
import { ConnectButton } from "@/components/shell/ConnectButton";
import { ErrorText, Loading } from "@tpl/ui/atoms";

/** The link's fragment (`#doc=…`), read in the browser only: it never reaches the server. */
function useHash(): string {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("hashchange", onChange);
      return () => window.removeEventListener("hashchange", onChange);
    },
    () => window.location.hash,
    () => "",
  );
}

/**
 * The page a payer opens from a pay link (W8): the invoice as it stands on-chain, its document checked against the
 * on-chain hash, and approve + pay into the Escrow. Everything shown comes from the chain; the API only serves the file.
 */
export function InvoicePay({ idText }: { idText: string }) {
  const id = parseInvoiceId(idText);
  if (id === null) return <ErrorText className="text-sm">&ldquo;{idText}&rdquo; is not an invoice number.</ErrorText>;
  return <InvoiceView id={id} />;
}

function InvoiceView({ id }: { id: bigint }) {
  const { address, chainId } = useConnection();
  const { invoice, entries, now, balance, allowance, error, refresh } = useInvoice(id, address);
  const docToken = docTokenFromHash(useHash());
  const payChainId = invoice && payRoute(invoice) === "spoke" ? SPOKE_CHAIN_ID : HUB_CHAIN_ID;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Invoice #{id.toString()}</h1>
        <ConnectButton chainId={payChainId} />
      </div>
      {error && <ErrorText className="text-sm">Couldn&apos;t read the invoice from the chain. Try again in a moment.</ErrorText>}
      {!error && (!invoice || now === undefined) && <Loading label="Reading the invoice from the chain…" />}
      {invoice && now !== undefined && (
        <InvoiceDetails
          invoice={invoice}
          entries={entries}
          now={now}
          docToken={docToken}
          payer={{ account: address, onPayChain: chainId === payChainId, balance }}
          allowance={allowance}
          onPaid={refresh}
        />
      )}
    </div>
  );
}

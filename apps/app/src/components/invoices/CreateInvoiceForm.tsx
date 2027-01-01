"use client";

import { useState } from "react";
import { zeroHash } from "viem";
import { usePublicClient, useWriteContract } from "wagmi";

import { type Doc, useInvoiceDocument } from "@/hooks/useInvoiceDocument";
import { REGISTRY } from "@/hooks/useInvoices";
import { useTransaction } from "@tpl/ui/hooks/useTransaction";

import { api } from "@/lib/api";
import { buildInvoiceInit, createdInvoiceId, dateInputValue, INVOICE_TOKENS, type InvoiceForm, PAY_URL, payLink } from "@/lib/invoices";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { CHAIN_SELECTORS } from "@tpl/shared/policy";

import { DocumentField } from "@/components/invoices/DocumentField";
import { PayLink } from "@/components/invoices/PayLink";
import { Button, ErrorText, Input, Result, Select } from "@tpl/ui/atoms";
import { AmountField } from "@tpl/ui/molecules/AmountField";
import { Field } from "@tpl/ui/molecules/Field";
import { Half, SplitPanel } from "@tpl/ui/molecules/SplitPanel";
import { etherscanLink } from "@tpl/ui/molecules/Toasts";

const DEFAULT_DUE_DAYS = 30;
const HUB_SELECTOR = Object.keys(CHAIN_SELECTORS).find((s) => CHAIN_SELECTORS[s] === "Sepolia") ?? "";
const USDC_INDEX = Math.max(
  0,
  INVOICE_TOKENS.findIndex((t) => t.symbol === "USDC"),
);
const EMPTY: InvoiceForm = {
  payer: "",
  payerChain: HUB_SELECTOR,
  dueDate: "",
  needsVerdict: false,
  tokenIndex: USDC_INDEX,
  amount: "",
  docHash: zeroHash,
};

/**
 * An OPERATOR member bills a customer (W7): payer, amount, token, due date and an optional document. Only the
 * document's keccak256 goes on-chain. After the invoice exists, the file goes to the API (B2, D70), which keeps it
 * only if it matches that hash, and the form shows the pay link to send (W8): the document's secret token rides in
 * the link's fragment.
 */
export function CreateInvoiceForm({ now, onCreated }: { now: bigint | undefined; onCreated: () => void }) {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();
  const { busy, error, run, clearError } = useTransaction();

  const [form, setForm] = useState<InvoiceForm>(EMPTY);
  const { doc, pick, forget, upload, save, startOver, fileKey } = useInvoiceDocument();
  const [created, setCreated] = useState<{ id: bigint; doc: Doc } | null>(null); // kept after the form empties: the pay link, and a retry

  const set = (patch: Partial<InvoiceForm>) => setForm((f) => ({ ...f, ...patch }));
  const changed = doc !== null || Object.entries(EMPTY).some(([key, value]) => form[key as keyof InvoiceForm] !== value);

  function clear() {
    setForm(EMPTY);
    forget();
    clearError();
  }

  // Until a date is picked, the default is 30 days after the chain's clock (which arrives after the first render).
  const dueDate = form.dueDate || (now === undefined ? "" : dateInputValue(now, DEFAULT_DUE_DAYS));
  const built = now === undefined ? null : buildInvoiceInit({ ...form, dueDate }, now);

  async function pickDocument(file: File | undefined) {
    set({ docHash: await pick(file) });
  }

  async function create() {
    if (!built?.ok || !client) return;
    setCreated(null);
    startOver();
    await run({ failed: "The invoice was not created." }, async (tx) => {
      const hash = await writeContract.mutateAsync({ ...REGISTRY, functionName: "createInvoice", args: [built.init] });
      const receipt = await tx.confirm(client, hash, `createInvoice reverted (tx ${hash})`);
      const id = createdInvoiceId(receipt.logs);
      clear();
      onCreated();
      tx.done("The invoice is on-chain. Copy its pay link to send it.", etherscanLink(hash));
      if (id === undefined) return;
      setCreated({ id, doc });
      await save(id, doc);
    });
  }

  return (
    <fieldset disabled={busy} className="contents">
      <SplitPanel>
        <Half className="text-sm">
          <h2 className="text-base text-muted-foreground">Create an invoice</h2>
          <AmountField
            amount={form.amount}
            onAmount={(amount) => set({ amount })}
            token={INVOICE_TOKENS[form.tokenIndex]!.symbol}
            tokens={INVOICE_TOKENS}
            onToken={(symbol) => set({ tokenIndex: INVOICE_TOKENS.findIndex((t) => t.symbol === symbol) })}
          />
          {built && !built.ok && form.amount !== "" && <ErrorText>{built.error}</ErrorText>}
          <Field label="Bill to">
            <Input value={form.payer} onChange={(e) => set({ payer: e.target.value })} placeholder="0x… (blank: any approved payee)" />
          </Field>
          <div className="mt-auto flex flex-wrap gap-3">
            <Button kind="main" busy={busy} disabled={!built?.ok || (doc !== null && "error" in doc)} onClick={create}>
              {busy ? "Waiting for your wallet…" : "Create invoice"}
            </Button>
            <Button kind="quiet" className="px-5" disabled={busy || (!changed && !error)} onClick={clear}>
              Clear
            </Button>
          </div>
          <ErrorText>{error}</ErrorText>
          {created && <Result>Invoice #{created.id.toString()} created.</Result>}
          {created?.doc && "bytes" in created.doc && !api && (
            <p className="text-muted-foreground">No document service is configured: send the file to the payer yourself.</p>
          )}
          {upload.state === "uploading" && <p className="text-muted-foreground">Saving the document…</p>}
          {upload.state === "failed" && created && (
            <div className="grid gap-2">
              <ErrorText>The invoice exists, but its document wasn&apos;t saved: {upload.error}</ErrorText>
              <Button kind="quiet" onClick={() => save(created.id, created.doc)}>
                Retry saving the document
              </Button>
            </div>
          )}
          {created && PAY_URL && upload.state !== "uploading" && (
            <PayLink link={payLink(PAY_URL, created.id, upload.state === "done" ? upload.token : undefined)} withDocument={upload.state === "done"} />
          )}
        </Half>
        <Half className="text-sm">
          <p className="text-2xl leading-snug font-semibold lg:pt-6">The customer pays into escrow</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Due, end of day UTC">
              <Input
                type="date"
                min={now === undefined ? undefined : dateInputValue(now, 0)} // today in UTC by the chain's clock: earlier days can't be picked
                value={dueDate}
                onChange={(e) => set({ dueDate: e.target.value })}
              />
            </Field>
            <Field label="They pay from">
              <Select value={form.payerChain} onChange={(e) => set({ payerChain: e.target.value })}>
                {Object.entries(CHAIN_SELECTORS).map(([selector, name]) => (
                  <option key={selector} value={selector}>
                    {name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <DocumentField key={fileKey} doc={doc} onPick={pickDocument} />
          <label className="flex items-start gap-3 leading-relaxed">
            <input
              className="mt-0.5 size-5 shrink-0 accent-primary"
              type="checkbox"
              checked={form.needsVerdict}
              onChange={(e) => set({ needsVerdict: e.target.checked })}
            />
            A clearer checks each payment before the Safe can take it
          </label>
          <p className="mt-auto text-xs leading-relaxed text-muted-foreground">
            Only the document&apos;s fingerprint goes on-chain. The file stays private.
          </p>
        </Half>
      </SplitPanel>
    </fieldset>
  );
}

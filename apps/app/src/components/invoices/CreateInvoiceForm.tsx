"use client";

import { useState, type ChangeEvent } from "react";
import { zeroHash, type Hex } from "viem";
import { usePublicClient, useWriteContract } from "wagmi";
import { etherscanLink, SENT, useToast } from "@tpl/ui/molecules/Toasts";
import { Cat } from "@tpl/ui/atoms/Cat";
import { REGISTRY } from "@/hooks/useInvoices";
import { api, documentType, uploadInvoiceDocument } from "@/lib/api";
import { shortReason } from "@/lib/logScan";
import {
  buildInvoiceInit,
  createdInvoiceId,
  dateInputValue,
  documentHash,
  INVOICE_TOKENS,
  MAX_DOC_BYTES,
  PAY_URL,
  payLink,
  type InvoiceForm,
} from "@/lib/invoices";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { CHAIN_SELECTORS } from "@tpl/shared/policy";

const DEFAULT_DUE_DAYS = 30;
const HUB_SELECTOR = Object.keys(CHAIN_SELECTORS).find((s) => CHAIN_SELECTORS[s] === "Sepolia") ?? "";
const USDC_INDEX = Math.max(
  0,
  INVOICE_TOKENS.findIndex((t) => t.symbol === "USDC"),
);
const input = "field";
const EMPTY: InvoiceForm = {
  payer: "",
  payerChain: HUB_SELECTOR,
  dueDate: "",
  needsVerdict: false,
  tokenIndex: USDC_INDEX,
  amount: "",
  docHash: zeroHash,
};

type Doc = { name: string; hash: Hex; bytes: Uint8Array; type: string } | { error: string } | null;
type Upload = { state: "idle" | "uploading" } | { state: "done"; token: string } | { state: "failed"; error: string };

/**
 * An OPERATOR member bills a customer (W7): payer, amount, token, due date and an optional document. Only the
 * document's keccak256 goes on-chain. After the invoice exists, the file goes to the API (B2, D70), which keeps it
 * only if it matches that hash, and the form shows the pay link to send (W8): the document's secret token rides in
 * the link's fragment.
 */
export function CreateInvoiceForm({ now, onCreated }: { now: bigint | undefined; onCreated: () => void }) {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();

  const startToast = useToast();

  const [form, setForm] = useState<InvoiceForm>(EMPTY);
  const [fileKey, setFileKey] = useState(0); // a file input is emptied by remounting it
  const [doc, setDoc] = useState<Doc>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: bigint; doc: Doc } | null>(null); // kept after the form empties: the pay link, and a retry
  const [upload, setUpload] = useState<Upload>({ state: "idle" });

  const set = (patch: Partial<InvoiceForm>) => setForm((f) => ({ ...f, ...patch }));
  const changed = doc !== null || Object.entries(EMPTY).some(([key, value]) => form[key as keyof InvoiceForm] !== value);

  function clear() {
    setForm(EMPTY);
    setDoc(null);
    setFileKey((key) => key + 1);
    setError(null);
  }

  // Until a date is picked, the default is 30 days after the chain's clock (which arrives after the first render).
  const dueDate = form.dueDate || (now === undefined ? "" : dateInputValue(now, DEFAULT_DUE_DAYS));
  const built = now === undefined ? null : buildInvoiceInit({ ...form, dueDate }, now);

  async function pickDocument(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setDoc(null);
      set({ docHash: zeroHash });
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setDoc({ error: `The file is over ${MAX_DOC_BYTES / 1024 / 1024} MB.` });
      set({ docHash: zeroHash });
      return;
    }
    // The content decides, not the name: a renamed zip is refused here, before the invoice exists.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = documentType(bytes);
    if (!type) {
      setDoc({ error: "This file isn't a PDF, PNG or JPEG. Choose another one." });
      set({ docHash: zeroHash });
      return;
    }
    const hash = documentHash(bytes);
    setDoc({ name: file.name, hash, bytes, type });
    set({ docHash: hash });
  }

  /** Sends the file to the API for invoice `id`; on failure the button below retries (the invoice already exists). */
  async function saveDocument(id: bigint, doc: Doc) {
    if (!api || !doc || !("bytes" in doc)) return;
    setUpload({ state: "uploading" });
    try {
      const stored = await uploadInvoiceDocument(api, id, doc.bytes, doc.type, doc.hash);
      setUpload({ state: "done", token: stored.token });
    } catch (e) {
      setUpload({ state: "failed", error: e instanceof Error ? e.message : String(e) });
    }
  }

  async function create() {
    if (!built?.ok || !client) return;
    setBusy(true);
    setError(null);
    setCreated(null);
    setUpload({ state: "idle" });
    const progress = startToast();
    try {
      const hash = await writeContract.mutateAsync({ ...REGISTRY, functionName: "createInvoice", args: [built.init] });
      progress.update(SENT);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`createInvoice reverted (tx ${hash})`);
      const id = createdInvoiceId(receipt.logs);
      clear();
      onCreated();
      progress.done("The invoice is on-chain. Copy its pay link to send it.", etherscanLink(hash));
      if (id === undefined) return;
      setCreated({ id, doc });
      await saveDocument(id, doc);
    } catch (e) {
      setError(shortReason(e));
      progress.fail("The invoice was not created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset disabled={busy} className="contents">
      <section className="split with-cat">
        <Cat />
        <div className="half text-sm">
          <h2 className="text-base text-muted-foreground">Create an invoice</h2>
          <div className="amount-row">
            <input
              className="field-amount"
              aria-label="Amount"
              inputMode="decimal"
              value={form.amount}
              onChange={(e) => set({ amount: e.target.value })}
              placeholder="0"
            />
            <select className="field-unit" aria-label="Token" value={form.tokenIndex} onChange={(e) => set({ tokenIndex: Number(e.target.value) })}>
              {INVOICE_TOKENS.map((t, i) => (
                <option key={t.symbol} value={i}>
                  {t.symbol}
                </option>
              ))}
            </select>
          </div>
          {built && !built.ok && form.amount !== "" && <p className="text-destructive">{built.error}</p>}
          <label className="grid gap-2">
            <span className="text-muted-foreground">Bill to</span>
            <input
              className={input}
              value={form.payer}
              onChange={(e) => set({ payer: e.target.value })}
              placeholder="0x… (blank: any approved payee)"
            />
          </label>
          <div className="mt-auto flex flex-wrap gap-3">
            <button className="btn btn-main" aria-busy={busy} disabled={!built?.ok || busy || (doc !== null && "error" in doc)} onClick={create}>
              {busy ? "Waiting for your wallet…" : "Create invoice"}
            </button>
            <button className="btn-quiet px-5" disabled={busy || (!changed && !error)} onClick={clear}>
              Clear
            </button>
          </div>
          {error && <p className="text-destructive">{error}</p>}
          {created && <p className="result-ok">Invoice #{created.id.toString()} created.</p>}
          {created?.doc && "bytes" in created.doc && !api && (
            <p className="text-muted-foreground">No document service is configured: send the file to the payer yourself.</p>
          )}
          {upload.state === "uploading" && <p className="text-muted-foreground">Saving the document…</p>}
          {upload.state === "failed" && created && (
            <div className="grid gap-2">
              <p className="text-destructive">The invoice exists, but its document wasn&apos;t saved: {upload.error}</p>
              <button className="btn-quiet" onClick={() => saveDocument(created.id, created.doc)}>
                Retry saving the document
              </button>
            </div>
          )}
          {created && PAY_URL && upload.state !== "uploading" && (
            <PayLink link={payLink(PAY_URL, created.id, upload.state === "done" ? upload.token : undefined)} withDocument={upload.state === "done"} />
          )}
        </div>
        <div className="half text-sm">
          <p className="text-2xl leading-snug font-semibold lg:pt-6">The customer pays into escrow</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-muted-foreground">Due, end of day UTC</span>
              <input
                className={input}
                type="date"
                min={now === undefined ? undefined : dateInputValue(now, 0)} // today in UTC by the chain's clock: earlier days can't be picked
                value={dueDate}
                onChange={(e) => set({ dueDate: e.target.value })}
              />
            </label>
            <label className="grid gap-2">
              <span className="text-muted-foreground">They pay from</span>
              <select className={input} value={form.payerChain} onChange={(e) => set({ payerChain: e.target.value })}>
                {Object.entries(CHAIN_SELECTORS).map(([selector, name]) => (
                  <option key={selector} value={selector}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="grid gap-2">
            <span className="text-muted-foreground">Document, optional</span>
            <input
              key={fileKey}
              className="field file:mr-3 file:border-0 file:bg-transparent file:font-semibold file:text-primary"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              aria-describedby="document-hint"
              onChange={pickDocument}
            />
            <span id="document-hint" className="text-xs text-muted-foreground">
              PDF, PNG or JPEG, up to {MAX_DOC_BYTES / 1024 / 1024} MB
            </span>
          </label>
          {doc && "hash" in doc && (
            <p className="text-xs break-all text-muted-foreground">
              {doc.name}: {doc.hash}
            </p>
          )}
          {doc && "error" in doc && <p className="text-destructive">{doc.error}</p>}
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
        </div>
      </section>
    </fieldset>
  );
}

/** The link to send the payer, with a copy button. With a document, the link is also the key to the file. */
function PayLink({ link, withDocument }: { link: string; withDocument: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }
  return (
    <div className="grid gap-1">
      <span className="text-muted-foreground">Pay link for the payer</span>
      <div className="flex gap-2">
        <input className={`${input} flex-1 font-mono text-xs`} readOnly value={link} aria-label="Pay link" onFocus={(e) => e.target.select()} />
        <button className="btn-quiet" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {withDocument && <p className="text-xs text-muted-foreground">Anyone with this link can open the document: send it to the payer only.</p>}
    </div>
  );
}

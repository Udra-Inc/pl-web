"use client";

import { useState, type ChangeEvent } from "react";
import { zeroHash, type Hex } from "viem";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import { Card } from "@/components/Card";
import { useMyRoles } from "@/hooks/useMyRoles";
import { REGISTRY } from "@/hooks/useInvoices";
import { shortReason } from "@/lib/logScan";
import { buildInvoiceInit, createdInvoiceId, dateInputValue, documentHash, INVOICE_TOKENS, MAX_DOC_BYTES, type InvoiceForm } from "@/lib/invoices";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { CHAIN_SELECTORS } from "@tpl/shared/policy";

const DEFAULT_DUE_DAYS = 30;
const HUB_SELECTOR = Object.keys(CHAIN_SELECTORS).find((s) => CHAIN_SELECTORS[s] === "Sepolia") ?? "";
const USDC_INDEX = Math.max(0, INVOICE_TOKENS.findIndex((t) => t.symbol === "USDC"));
const input = "rounded-md border border-black/15 p-2 dark:border-white/20";

type Doc = { name: string; hash: Hex } | { error: string } | null;

/**
 * An OPERATOR member bills a customer (W7): payer, amount, token, due date and an optional document. Only the
 * document's keccak256 goes on-chain; the file stays with the issuer, who sends it to the payer, and anyone holding it
 * can check it against the hash in the list.
 */
export function CreateInvoiceForm({ now, onCreated }: { now: bigint | undefined; onCreated: () => void }) {
  const { address } = useConnection();
  const { roles } = useMyRoles(address);
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const writeContract = useWriteContract();

  const [form, setForm] = useState<InvoiceForm>({
    payer: "",
    payerChain: HUB_SELECTOR,
    dueDate: "",
    needsVerdict: false,
    tokenIndex: USDC_INDEX,
    amount: "",
    docHash: zeroHash,
  });
  const [doc, setDoc] = useState<Doc>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<bigint | null>(null);

  const set = (patch: Partial<InvoiceForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setCreated(null);
  };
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
    const hash = documentHash(new Uint8Array(await file.arrayBuffer()));
    setDoc({ name: file.name, hash });
    set({ docHash: hash });
  }

  async function create() {
    if (!built?.ok || !client) return;
    setBusy(true);
    setError(null);
    setCreated(null);
    try {
      const hash = await writeContract.mutateAsync({ ...REGISTRY, functionName: "createInvoice", args: [built.init] });
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`createInvoice reverted (tx ${hash})`);
      setCreated(createdInvoiceId(receipt.logs) ?? null);
      onCreated();
    } catch (e) {
      setError(shortReason(e));
    } finally {
      setBusy(false);
    }
  }

  const title = "Create an invoice";
  if (!address) return <Card title={title}>Connect an OPERATOR wallet to create invoices.</Card>;
  if (roles && !roles.operator) {
    return <Card title={title}>This wallet is not an OPERATOR member, so it can&apos;t create invoices.</Card>;
  }

  return (
    <Card title={title} note="OPERATOR">
      <div className="grid gap-3 text-sm">
        <label className="grid gap-1">
          <span className="opacity-70">Payer address</span>
          <input className={input} value={form.payer} onChange={(e) => set({ payer: e.target.value })} placeholder="0x… (blank: any active payee)" />
        </label>
        <div className="flex flex-wrap gap-3">
          <label className="grid flex-1 gap-1">
            <span className="opacity-70">Amount</span>
            <input className={input} inputMode="decimal" value={form.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="500.00" />
          </label>
          <label className="grid gap-1">
            <span className="opacity-70">Token</span>
            <select className={input} value={form.tokenIndex} onChange={(e) => set({ tokenIndex: Number(e.target.value) })}>
              {INVOICE_TOKENS.map((t, i) => (
                <option key={t.symbol} value={i}>
                  {t.symbol}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="grid flex-1 gap-1">
            <span className="opacity-70">Due date (end of day, UTC)</span>
            <input className={input} type="date" value={dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
          </label>
          <label className="grid flex-1 gap-1">
            <span className="opacity-70">Payer pays from</span>
            <select className={input} value={form.payerChain} onChange={(e) => set({ payerChain: e.target.value })}>
              {Object.entries(CHAIN_SELECTORS).map(([selector, name]) => (
                <option key={selector} value={selector}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.needsVerdict} onChange={(e) => set({ needsVerdict: e.target.checked })} />
          <span>Needs a CLEARER verdict before the Safe can take the money</span>
        </label>
        <label className="grid gap-1">
          <span className="opacity-70">Document (optional: only its hash goes on-chain)</span>
          <input type="file" onChange={pickDocument} />
        </label>
        {doc && "hash" in doc && (
          <p className="break-all text-xs opacity-70">
            {doc.name}: {doc.hash}. Keep the file and send it to the payer: it is not stored anywhere.
          </p>
        )}
        {doc && "error" in doc && <p className="text-red-600">{doc.error}</p>}
        {built && !built.ok && form.amount !== "" && <p className="text-red-600">{built.error}</p>}
        <button
          className="w-fit rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
          disabled={!built?.ok || busy || (doc !== null && "error" in doc)}
          onClick={create}
        >
          {busy ? "Waiting for your wallet…" : "Create invoice"}
        </button>
        {error && <p className="text-red-600">{error}</p>}
        {created !== null && <p className="text-green-700 dark:text-green-400">Invoice #{created.toString()} created.</p>}
      </div>
    </Card>
  );
}

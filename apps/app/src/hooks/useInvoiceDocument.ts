"use client";

import { useState } from "react";
import { type Hex, zeroHash } from "viem";

import { api, documentType, uploadInvoiceDocument } from "@/lib/api";
import { documentHash, MAX_DOC_BYTES } from "@/lib/invoices";

export type Doc = { name: string; hash: Hex; bytes: Uint8Array; type: string } | { error: string } | null;
type Upload = { state: "idle" | "uploading" } | { state: "done"; token: string } | { state: "failed"; error: string };

/** The document of a new invoice: checked and hashed when picked, sent to the API once the invoice exists (B2, D70). */
export function useInvoiceDocument() {
  const [fileKey, setFileKey] = useState(0); // a file input is emptied by remounting it
  const [doc, setDoc] = useState<Doc>(null);
  const [upload, setUpload] = useState<Upload>({ state: "idle" });

  /** Returns the hash that goes on-chain; zero for no file, or one we can't take. */
  async function pick(file: File | undefined): Promise<Hex> {
    if (!file) {
      setDoc(null);
      return zeroHash;
    }
    if (file.size > MAX_DOC_BYTES) {
      setDoc({ error: `The file is over ${MAX_DOC_BYTES / 1024 / 1024} MB.` });
      return zeroHash;
    }
    // The content decides, not the name: a renamed zip is refused here, before the invoice exists.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = documentType(bytes);
    if (!type) {
      setDoc({ error: "This file isn't a PDF, PNG or JPEG. Choose another one." });
      return zeroHash;
    }
    const hash = documentHash(bytes);
    setDoc({ name: file.name, hash, bytes, type });
    return hash;
  }

  function forget() {
    setDoc(null);
    setFileKey((key) => key + 1);
  }

  /** Sends the file to the API for invoice `id`; on failure the form offers to try again (the invoice already exists). */
  async function save(id: bigint, doc: Doc) {
    if (!api || !doc || !("bytes" in doc)) return;
    setUpload({ state: "uploading" });
    try {
      const stored = await uploadInvoiceDocument(api, id, doc.bytes, doc.type, doc.hash);
      setUpload({ state: "done", token: stored.token });
    } catch (e) {
      setUpload({ state: "failed", error: e instanceof Error ? e.message : String(e) });
    }
  }

  const startOver = () => setUpload({ state: "idle" });
  return { doc, fileKey, pick, forget, upload, save, startOver };
}

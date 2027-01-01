"use client";

import { useEffect, useState } from "react";
import { type Hex, zeroHash } from "viem";

import { API_URL, type DocumentResult, fetchVerifiedDocument } from "@/lib/document";

import { ErrorText } from "@tpl/ui/atoms";

/** The invoice's document, offered only once its bytes match the on-chain hash (checked here, not by the API). */
export function DocumentPanel({ invoiceId, docHash, token }: { invoiceId: bigint; docHash: Hex; token: string | undefined }) {
  const [result, setResult] = useState<(DocumentResult & { url?: string }) | null>(null);
  const canFetch = docHash !== zeroHash && token !== undefined && API_URL !== "";

  // Fetch, check, and make a download link for the checked bytes. The file is never shown inside this page.
  useEffect(() => {
    if (!canFetch) return;
    let cancelled = false;
    let url: string | undefined;
    void fetchVerifiedDocument(API_URL, invoiceId, token!, docHash).then((r) => {
      if (cancelled) return;
      if (r.ok) url = URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: r.contentType }));
      setResult({ ...r, url });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [canFetch, invoiceId, token, docHash]);

  let body;
  if (docHash === zeroHash) body = <p className="text-muted-foreground">This invoice has no document.</p>;
  else if (!token) body = <p className="text-muted-foreground">This invoice has a document. Ask the sender for the full pay link to see it.</p>;
  else if (API_URL === "") body = <p className="text-muted-foreground">This page isn&apos;t set up to show documents.</p>;
  else if (!result) body = <p className="text-muted-foreground">Checking the document…</p>;
  else if (!result.ok) body = <ErrorText>{result.reason}</ErrorText>;
  else
    body = (
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-success">Verified: it matches the hash on the invoice.</span>
        {result.url && (
          <a className="btn-quiet" href={result.url} download={result.filename}>
            Download {result.filename}
          </a>
        )}
      </div>
    );

  return (
    <section className="grid gap-3" data-testid="document">
      <h2 className="text-muted-foreground">Document</h2>
      {body}
    </section>
  );
}

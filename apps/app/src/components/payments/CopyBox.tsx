"use client";

import { useState } from "react";

const COPIED_MS = 2_000;

/** A read-only box with a Copy button, for handing a package to the next person (W3: no backend yet). */
export function CopyBox({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setError(null);
      setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      setError("Couldn't copy: select the text and copy it by hand");
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <button className="btn-quiet text-sm" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <textarea readOnly value={text} rows={8} className="field font-mono text-xs" />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

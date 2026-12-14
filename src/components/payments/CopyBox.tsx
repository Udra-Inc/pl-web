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
        <button className="rounded-md border border-black/15 px-3 py-1 text-sm dark:border-white/20" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <textarea readOnly value={text} rows={8} className="w-full rounded-md border border-black/10 p-2 font-mono text-xs dark:border-white/15" />
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

"use client";

import { useState } from "react";

import { Button } from "../atoms/Button";
import { ErrorText } from "../atoms/ErrorText";
import { Input, TextArea } from "../atoms/Input";

const COPIED_MS = 2_000;

function useCopy(text: string) {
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
  return { label: copied ? "Copied" : "Copy", copy, error };
}

/** A read-only box with a Copy button, for handing a package to the next person (W3). */
export function CopyBox({ label, text }: { label: string; text: string }) {
  const { label: action, copy, error } = useCopy(text);
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <Button kind="quiet" className="text-sm" onClick={copy}>
          {action}
        </Button>
      </div>
      <TextArea readOnly value={text} rows={8} />
      <ErrorText className="text-sm">{error}</ErrorText>
    </div>
  );
}

/** The same for one line, such as a link. */
export function CopyLine({ label, text }: { label: string; text: string }) {
  const { label: action, copy, error } = useCopy(text);
  return (
    <>
      <div className="flex gap-2">
        <Input className="flex-1 font-mono text-xs" readOnly value={text} aria-label={label} onFocus={(e) => e.target.select()} />
        <Button kind="quiet" onClick={copy}>
          {action}
        </Button>
      </div>
      <ErrorText className="text-xs">{error}</ErrorText>
    </>
  );
}

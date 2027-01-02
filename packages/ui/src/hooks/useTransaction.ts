"use client";

import { useCallback, useRef, useState } from "react";

import { useToast } from "../molecules/Toasts";
import { type RunOptions, runTransaction, type Transaction } from "./transaction";

/**
 * Every button that needs the wallet works through this: lock the form, follow the request in a message, show why it
 * failed, unlock. `run(options, steps)`: `steps` says `tx.done(…)` itself, because only it knows what was done.
 */
export function useTransaction() {
  const startToast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  const run = useCallback(
    (options: RunOptions, steps: (tx: Transaction) => Promise<void>) => runTransaction({ lock, startToast, setBusy, setError }, options, steps),
    [startToast],
  );
  const clearError = useCallback(() => setError(null), []);
  return { busy, error, run, clearError };
}

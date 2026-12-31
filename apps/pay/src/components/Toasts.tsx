"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

const SHOWN_MS = 7_000;

type Kind = "working" | "done" | "failed";
type Toast = { id: number; kind: Kind; text: string };

/** One message that follows a request from the wallet to the chain, then says how it ended. */
export type Progress = { update: (text: string) => void; done: (text: string) => void; fail: (text: string) => void };

export const IN_WALLET = "Check your wallet and confirm.";
export const SENT = "Request sent. Waiting for the chain to confirm it.";

const SILENT: Progress = { update: () => {}, done: () => {}, fail: () => {} };
const ToastContext = createContext<(text?: string) => Progress>(() => SILENT);

/** `const progress = startToast()` when a button is pressed; then `update`, and `done` or `fail` (W12, D89). */
export function useToast() {
  return useContext(ToastContext);
}

export function Toasts({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const start = useCallback((text = IN_WALLET): Progress => {
    const id = nextId.current++;
    const show = (kind: Kind, message: string) => {
      setToasts((all) => all.map((toast) => (toast.id === id ? { id, kind, text: message } : toast)));
      if (kind === "working") return;
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setToasts((all) => all.filter((toast) => toast.id !== id));
      }, SHOWN_MS);
      timers.current.add(timer);
    };
    setToasts((all) => [...all, { id, kind: "working", text }]);
    return { update: (m) => show("working", m), done: (m) => show("done", m), fail: (m) => show("failed", m) };
  }, []);

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach(clearTimeout);
  }, []);

  const list = useMemo(
    () =>
      toasts.map(({ id, kind, text }) => (
        <p key={id} className={`toast toast-${kind}`}>
          {text}
        </p>
      )),
    [toasts],
  );

  return (
    <ToastContext value={start}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-10 grid justify-items-end gap-2">
        {list}
      </div>
    </ToastContext>
  );
}

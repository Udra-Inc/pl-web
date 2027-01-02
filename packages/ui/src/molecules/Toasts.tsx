"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { explorerTx } from "@tpl/shared/contracts";

const SHOWN_MS = 7_000;
const SHOWN_WITH_LINK_MS = 10_000; // time to reach the link, by mouse or keyboard

type Kind = "working" | "done" | "failed";
type ToastLink = { href: string; label: string };
type Toast = { id: number; kind: Kind; text: string; link?: ToastLink };

/** One message that follows a request from the wallet to the chain, then says how it ended. */
export type Progress = {
  update: (text: string) => void;
  done: (text: string, link?: ToastLink) => void;
  fail: (text: string) => void;
};

/** The success toast's link to the transaction; none on a local chain. */
export function etherscanLink(hash: string): ToastLink | undefined {
  const href = explorerTx(hash);
  return href ? { href, label: "View on Etherscan" } : undefined;
}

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
    const show = (kind: Kind, message: string, link?: ToastLink) => {
      setToasts((all) => all.map((toast) => (toast.id === id ? { id, kind, text: message, link } : toast)));
      if (kind === "working") return;
      const timer = setTimeout(
        () => {
          timers.current.delete(timer);
          setToasts((all) => all.filter((toast) => toast.id !== id));
        },
        link ? SHOWN_WITH_LINK_MS : SHOWN_MS,
      );
      timers.current.add(timer);
    };
    setToasts((all) => [...all, { id, kind: "working", text }]);
    return { update: (m) => show("working", m), done: (m, link) => show("done", m, link), fail: (m) => show("failed", m) };
  }, []);

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach(clearTimeout);
  }, []);

  const list = useMemo(
    () =>
      toasts.map(({ id, kind, text, link }) => (
        // The list ignores the pointer so it never covers the page; a toast with a link takes it back
        <p key={id} className={`toast toast-${kind} ${link ? "pointer-events-auto" : ""}`}>
          {text}
          {link && (
            <a className="link whitespace-nowrap" href={link.href} target="_blank" rel="noreferrer">
              {link.label}
            </a>
          )}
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

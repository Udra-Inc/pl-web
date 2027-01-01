import type { ComponentProps, ReactNode } from "react";

import { Cat } from "../atoms/Cat";

/** The page's main panel: what it is for in the left `Half`, what decides it in the right one, the calico on top. */
export function SplitPanel({ awake, children, ...props }: { awake?: boolean; children: ReactNode } & Omit<ComponentProps<"section">, "className">) {
  return (
    <section className="split with-cat" {...props}>
      <Cat awake={awake} />
      {children}
    </section>
  );
}

export function Half({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`half ${className}`}>{children}</div>;
}

/** The calico on a single panel, for a page or a list with little to show. */
export function CatPanel({ awake, className, children }: { awake?: boolean; className: string; children: ReactNode }) {
  return (
    <section className={`panel with-cat relative ${className}`}>
      <Cat awake={awake} />
      {children}
    </section>
  );
}

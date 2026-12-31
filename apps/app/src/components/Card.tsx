import type { ReactNode } from "react";
import { shortReason } from "@/lib/logScan";

type Section = { title: string; note?: ReactNode; isPending?: boolean; error?: Error | null; children?: ReactNode };

/** A section in a box: title, then loading / error / content (W2). */
export function Card(section: Section) {
  return (
    <section className="panel">
      <Heading {...section} />
      <Body {...section} />
    </section>
  );
}

/** The same without a box, for what supports the page's main panel (D89). */
export function Quiet(section: Section) {
  return (
    <section className="grid min-w-0 content-start gap-3">
      <Heading {...section} />
      <Body {...section} />
    </section>
  );
}

function Heading({ title, note }: Section) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-muted-foreground">{title}</h2>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </div>
  );
}

function Body({ isPending, error, children }: Section) {
  if (error) return <p className="text-sm text-destructive">Could not read the contracts: {shortReason(error)}</p>;
  if (isPending) return <Loading label="Reading the chain…" />;
  return children;
}

/** Grey bars where the content will be. */
export function Loading({ label }: { label: string }) {
  return (
    <div className="grid gap-3" role="status">
      <span className="sr-only">{label}</span>
      <span className="loading w-3/4" />
      <span className="loading w-1/2" />
    </div>
  );
}

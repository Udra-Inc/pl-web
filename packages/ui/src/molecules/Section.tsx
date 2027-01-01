import type { ReactNode } from "react";

import { shortReason } from "@tpl/shared/errors";

import { ErrorText } from "../atoms/ErrorText";
import { Loading } from "../atoms/Loading";

type SectionProps = { title: string; note?: ReactNode; isPending?: boolean; error?: Error | null; children?: ReactNode };

/** A section in a box: title, then loading / error / content (W2). */
export function Card(section: SectionProps) {
  return (
    <section className="panel">
      <Heading {...section} />
      <Body {...section} />
    </section>
  );
}

/** The same without a box, for what supports the page's main panel (D89). */
export function Quiet(section: SectionProps) {
  return (
    <section className="grid min-w-0 content-start gap-3">
      <Heading {...section} />
      <Body {...section} />
    </section>
  );
}

function Heading({ title, note }: SectionProps) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-muted-foreground">{title}</h2>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </div>
  );
}

function Body({ isPending, error, children }: SectionProps) {
  if (error) return <ErrorText className="text-sm">Could not read the contracts: {shortReason(error)}</ErrorText>;
  if (isPending) return <Loading label="Reading the chain…" />;
  return children;
}

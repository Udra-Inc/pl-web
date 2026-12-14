import type { ReactNode } from "react";

/** A dashboard section: title, then loading / error / content (W2). Shared by the read-only cards. */
export function Card({
  title,
  note,
  isPending,
  error,
  children,
}: {
  title: string;
  note?: string;
  isPending?: boolean;
  error?: Error | null;
  children?: ReactNode;
}) {
  let body: ReactNode = children;
  if (error) body = <p className="text-sm text-red-600">Could not read the contracts: {error.message}</p>;
  else if (isPending) body = <p className="text-sm opacity-70">Reading Sepolia…</p>;

  return (
    <section className="rounded-lg border border-black/10 p-6 dark:border-white/15">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-medium">{title}</h2>
        {note && <span className="text-xs opacity-60">{note}</span>}
      </div>
      {body}
    </section>
  );
}

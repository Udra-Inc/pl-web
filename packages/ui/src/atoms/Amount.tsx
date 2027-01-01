import type { ComponentProps, ReactNode } from "react";

/** The one number the page is about, with its token. */
export function Amount({ value, unit, ...props }: { value: ReactNode; unit: ReactNode } & Omit<ComponentProps<"p">, "className" | "children">) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-4" {...props}>
      <strong className="amount">{value}</strong>
      <span className="text-2xl font-medium text-muted-foreground">{unit}</span>
    </p>
  );
}

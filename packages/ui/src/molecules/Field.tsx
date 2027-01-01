import type { ReactNode } from "react";

/** A label above its input. `tight`: closer together, for the small forms. */
export function Field({ label, tight = false, children }: { label: ReactNode; tight?: boolean; children: ReactNode }) {
  return (
    <label className={`grid grid-cols-1 ${tight ? "gap-1" : "gap-2"}`}>
      <span className="text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

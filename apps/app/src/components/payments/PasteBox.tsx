import type { ReactNode } from "react";

import { api } from "@/lib/api";

/** The boxes for passing packages by hand (W3), folded away while the signature service does that job (W12). */
export function PasteBox({ children }: { children: ReactNode }) {
  if (!api) return children;
  return (
    <details>
      <summary className="w-fit text-muted-foreground hover:text-foreground">Paste a package by hand</summary>
      <div className="mt-3 grid gap-3">{children}</div>
    </details>
  );
}

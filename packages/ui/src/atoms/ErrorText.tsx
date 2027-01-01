import type { ReactNode } from "react";

/** What went wrong, in red. Nothing to say: nothing on the page. */
export function ErrorText({ children, className = "" }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return <p className={`text-destructive ${className}`}>{children}</p>;
}

import type { ReactNode } from "react";

/** A link to another site, in a new tab. No address (a local chain has no explorer): no link. */
export function ExternalLink({ href, className = "", children }: { href: string | undefined; className?: string; children: ReactNode }) {
  if (!href) return null;
  return (
    <a className={`link ${className}`} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

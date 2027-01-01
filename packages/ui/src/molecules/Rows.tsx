import type { ReactNode } from "react";

/** Names on the left, values on the right. */
export function Rows({ className = "", children }: { className?: string; children: ReactNode }) {
  return <dl className={`rows ${className}`}>{children}</dl>;
}

/** `muted`: the value matters more than its name. */
export function Row({
  label,
  muted = false,
  title,
  className,
  children,
}: {
  label: ReactNode;
  muted?: boolean;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt title={title} className={muted ? "text-muted-foreground" : undefined}>
        {label}
      </dt>
      <dd className={className}>{children}</dd>
    </div>
  );
}

import type { ComponentProps } from "react";

/** The good answer to something the person just did. */
export function Result({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`result-ok ${className}`} {...props} />;
}

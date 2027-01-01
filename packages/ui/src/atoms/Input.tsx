import type { ComponentProps } from "react";

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`field ${className}`} {...props} />;
}

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`field ${className}`} {...props} />;
}

/** For JSON packages, so in a small fixed-width font. */
export function TextArea({ className = "", ...props }: ComponentProps<"textarea">) {
  return <textarea className={`field font-mono text-xs ${className}`} {...props} />;
}

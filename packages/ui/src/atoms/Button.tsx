import type { ComponentProps } from "react";

const KIND = { main: "btn btn-main", normal: "btn", quiet: "btn-quiet" };

/**
 * `main` is the one thing the page is for, `quiet` the way back. While `busy` it shows a spinner and can't be pressed
 * again, whatever `disabled` says.
 */
export function Button({
  kind = "normal",
  busy,
  disabled,
  className = "",
  ...props
}: ComponentProps<"button"> & { kind?: keyof typeof KIND; busy?: boolean }) {
  return <button className={`${KIND[kind]} ${className}`} aria-busy={busy} disabled={busy || disabled} {...props} />;
}

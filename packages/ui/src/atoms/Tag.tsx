import type { ComponentProps } from "react";

const TONE = { plain: "", ok: "tag-ok", warn: "tag-warn" };

export type Tone = keyof typeof TONE;

export function Tag({ tone = "plain", ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return <span className={`tag ${TONE[tone]}`} {...props} />;
}

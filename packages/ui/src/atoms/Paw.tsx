/** One approver's signature: filled once signed. A drawing only: `Paws` says it in words. */
export function Paw({ signed }: { signed: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`size-10 ${signed ? "text-primary" : "text-muted-foreground"}`}>
      <g fill={signed ? "currentColor" : "none"} stroke="currentColor" strokeWidth={signed ? 0 : 4.5}>
        <path d="M50 50 C66 50 80 66 78 80 C76 92 62 90 50 88 C38 90 24 92 22 80 C20 66 34 50 50 50 Z" />
        <ellipse cx="17" cy="47" rx="9.5" ry="13" transform="rotate(-24 17 47)" />
        <ellipse cx="37" cy="26" rx="10" ry="14.5" transform="rotate(-8 37 26)" />
        <ellipse cx="63" cy="26" rx="10" ry="14.5" transform="rotate(8 63 26)" />
        <ellipse cx="83" cy="47" rx="9.5" ry="13" transform="rotate(24 83 47)" />
      </g>
    </svg>
  );
}

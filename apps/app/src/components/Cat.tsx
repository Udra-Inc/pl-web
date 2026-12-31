/**
 * The calico (D89): the head is the logo, the paw stands for one approver's signature, and the cat lying on a panel
 * opens its eyes when something needs a person. Drawings only: screen readers get the words next to them.
 */

const CREAM = "#fff3e2";
const ORANGE = "#ffa552";
const DARK = "#57496f";
const LINE = "#15113a";

function Head({ awake }: { awake: boolean }) {
  return (
    <>
      <path d="M14 10 L38 26 Q50 23 62 26 L86 10 Q92 34 90 56 Q86 90 50 90 Q14 90 10 56 Q8 34 14 10 Z" fill={CREAM} />
      <path d="M14 10 L38 26 Q44 40 34 52 Q22 60 10 54 Q8 34 14 10 Z" fill={ORANGE} />
      <path d="M86 10 L62 26 Q58 38 68 46 Q80 52 90 46 Q91 28 86 10 Z" fill={DARK} />
      {awake ? (
        <>
          <circle cx="32" cy="57" r="8" fill={LINE} />
          <circle cx="68" cy="57" r="8" fill={LINE} />
          <circle cx="35" cy="54" r="2.6" fill="#ffffff" />
          <circle cx="71" cy="54" r="2.6" fill="#ffffff" />
        </>
      ) : (
        <path d="M24 57 Q32 65 40 57 M60 57 Q68 65 76 57" fill="none" stroke={LINE} strokeWidth="4.5" strokeLinecap="round" />
      )}
      <path d="M44 72 Q50 77 56 72" fill="none" stroke={LINE} strokeWidth="4.5" strokeLinecap="round" />
    </>
  );
}

export function CatLogo({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`shrink-0 ${className}`}>
      <Head awake={false} />
    </svg>
  );
}

/** Lies on the top edge of a `.split.with-cat` panel. */
export function Cat({ awake = false }: { awake?: boolean }) {
  return (
    <svg viewBox="0 0 220 160" aria-hidden="true" className="cat" data-testid={awake ? "cat-awake" : "cat-asleep"}>
      <g className="cat-tail" fill="none" strokeWidth="13" strokeLinecap="round">
        <path d="M46 103 C20 102 16 120 22 138 C25 149 17 155 11 149" stroke={CREAM} />
        <path d="M21 134 C25 149 17 155 11 149" stroke={ORANGE} />
      </g>
      <path d="M32 110 C26 66 66 44 112 50 C150 54 176 78 178 110 Z" fill={CREAM} />
      <path d="M33 92 C38 62 66 47 94 48 C98 66 82 78 66 80 C52 82 44 96 33 92 Z" fill={ORANGE} />
      <path d="M104 49 C130 50 146 60 156 71 C146 86 122 84 112 72 C106 65 102 56 104 49 Z" fill={DARK} />
      <g transform="translate(130 32) scale(.74)">
        <Head awake={awake} />
      </g>
      <g fill={CREAM} stroke="#d9cdbd" strokeWidth="1.5">
        <path d="M150 110 Q150 99 162 99 Q174 99 174 110 Z" />
        <path d="M176 110 Q176 99 188 99 Q200 99 200 110 Z" />
      </g>
    </svg>
  );
}

function Paw({ signed }: { signed: boolean }) {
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

/** One paw per approver needed, filled once signed. */
export function Paws({ signed, needed }: { signed: number; needed: number }) {
  return (
    <div role="img" aria-label={`${signed} of ${needed} approvers signed`} className="flex flex-wrap gap-2">
      {Array.from({ length: needed }, (_, i) => (
        <Paw key={i} signed={i < signed} />
      ))}
    </div>
  );
}

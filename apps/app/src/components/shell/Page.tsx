import type { ReactNode } from "react";

import { MembersOnly } from "@/components/shell/MembersOnly";

/** A page and its content; `membersOnly` pages need a treasury role (W12). The menu shows the title, so it is only read out. */
export function Page({ title, membersOnly = false, children }: { title: string; membersOnly?: boolean; children: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-6xl content-start gap-9 px-5 pt-6 pb-16 sm:px-10">
      <h1 className="sr-only">{title}</h1>
      {membersOnly ? <MembersOnly>{children}</MembersOnly> : children}
    </main>
  );
}

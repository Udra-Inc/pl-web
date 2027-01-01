import type { ReactNode } from "react";

import { CatLogo } from "../atoms/Cat";

/** The 404 page of both apps: the calico is the zero. `children`: what happened and where to go. */
export function NotFound({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-center justify-items-center gap-6 px-5 pt-6 pb-24 text-center">
      <p aria-hidden="true" className="not-found">
        4<CatLogo awake className="blinks" />4
      </p>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}

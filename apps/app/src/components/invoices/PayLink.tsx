"use client";

import { CopyLine } from "@tpl/ui/molecules/CopyBox";

/** The link to send the payer, with a copy button. With a document, the link is also the key to the file. */
export function PayLink({ link, withDocument }: { link: string; withDocument: boolean }) {
  return (
    <div className="grid gap-1">
      <span className="text-muted-foreground">Pay link for the payer</span>
      <CopyLine label="Pay link" text={link} />
      {withDocument && <p className="text-xs text-muted-foreground">Anyone with this link can open the document: send it to the payer only.</p>}
    </div>
  );
}

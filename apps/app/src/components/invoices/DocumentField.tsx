import type { Doc } from "@/hooks/useInvoiceDocument";

import { MAX_DOC_BYTES } from "@/lib/invoices";

import { ErrorText, Input } from "@tpl/ui/atoms";
import { Field } from "@tpl/ui/molecules/Field";

/** Picks the invoice's document: a PDF or a picture. A new `key` empties it. */
export function DocumentField({ doc, onPick }: { doc: Doc; onPick: (file: File | undefined) => void }) {
  return (
    <>
      <Field label="Document, optional">
        <Input
          className="file:mr-3 file:border-0 file:bg-transparent file:font-semibold file:text-primary"
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          aria-describedby="document-hint"
          onChange={(e) => onPick(e.target.files?.[0])}
        />
        <span id="document-hint" className="text-xs text-muted-foreground">
          PDF, PNG or JPEG, up to {MAX_DOC_BYTES / 1024 / 1024} MB
        </span>
      </Field>
      {doc && "hash" in doc && (
        <p className="text-xs break-all text-muted-foreground">
          {doc.name}: {doc.hash}
        </p>
      )}
      {doc && "error" in doc && <ErrorText>{doc.error}</ErrorText>}
    </>
  );
}

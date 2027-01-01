import { Paw } from "../atoms/Paw";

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

import { shortReason } from "@/lib/logScan";

/** What would stop (red) or delay (amber) a payout to Base if it was executed now (W11c). */
export function PayoutNotes({ problems = [], warnings = [], error }: { problems?: string[]; warnings?: string[]; error?: Error | null }) {
  if (error) return <p className="text-destructive">Could not check the payment to Base: {shortReason(error)}</p>;
  return (
    <>
      {problems.map((problem) => (
        <p key={problem} className="text-destructive">
          {problem}
        </p>
      ))}
      {warnings.map((warning) => (
        <p key={warning} className="text-warning">
          {warning}
        </p>
      ))}
    </>
  );
}

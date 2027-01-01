import { shortReason } from "@tpl/shared/errors";
import { ErrorText } from "@tpl/ui/atoms/ErrorText";

/** What would stop (red) or delay (amber) a payout to Base if it was executed now (W11c). */
export function PayoutNotes({ problems = [], warnings = [], error }: { problems?: string[]; warnings?: string[]; error?: Error | null }) {
  if (error) return <ErrorText>Could not check the payment to Base: {shortReason(error)}</ErrorText>;
  return (
    <>
      {problems.map((problem) => (
        <ErrorText key={problem}>{problem}</ErrorText>
      ))}
      {warnings.map((warning) => (
        <p key={warning} className="text-warning">
          {warning}
        </p>
      ))}
    </>
  );
}

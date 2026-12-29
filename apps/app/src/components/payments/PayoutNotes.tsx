/** What would stop (red) or delay (amber) a payout to Base if it was executed now (W11c). */
export function PayoutNotes({ problems = [], warnings = [], error }: { problems?: string[]; warnings?: string[]; error?: Error | null }) {
  if (error) return <p className="text-red-600">Could not check the payment to Base: {error.message.split("\n")[0]}</p>;
  return (
    <>
      {problems.map((problem) => (
        <p key={problem} className="text-red-600">
          {problem}
        </p>
      ))}
      {warnings.map((warning) => (
        <p key={warning} className="text-amber-700 dark:text-amber-400">
          {warning}
        </p>
      ))}
    </>
  );
}

/** The big amount and its token on one line, which fills in on focus. */
export function AmountField({
  amount,
  onAmount,
  token,
  tokens,
  onToken,
}: {
  amount: string;
  onAmount: (text: string) => void;
  token: string;
  tokens: readonly { symbol: string }[];
  onToken: (symbol: string) => void;
}) {
  return (
    <div className="amount-row">
      <input
        className="field-amount"
        aria-label="Amount"
        inputMode="decimal"
        value={amount}
        onChange={(e) => onAmount(e.target.value)}
        placeholder="0"
      />
      <select className="field-unit" aria-label="Token" value={token} onChange={(e) => onToken(e.target.value)}>
        {tokens.map(({ symbol }) => (
          <option key={symbol}>{symbol}</option>
        ))}
      </select>
    </div>
  );
}

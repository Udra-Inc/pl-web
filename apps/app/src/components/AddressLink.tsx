import { explorerAddress } from "@tpl/shared/contracts";
import { shortAddress } from "@tpl/shared/format";
import { HUB_SELECTOR, SPOKE_SELECTOR } from "@tpl/shared/policy";

/**
 * An address the user can follow on the block explorer of its own chain. Same text as before, in the surrounding font;
 * plain text on a local chain, another chain or the zero address. Never put one inside a button or another link.
 * The pay app has its own copy: the apps don't import each other, and @tpl/shared has no React.
 */
export function AddressLink({ address, chain = HUB_SELECTOR, full = false }: { address: string; chain?: bigint; full?: boolean }) {
  const text = full ? address : shortAddress(address);
  const href = explorerAddress(address, chain);
  if (!href) return <span title={address}>{text}</span>;
  const explorer = chain === SPOKE_SELECTOR ? "Basescan" : "Etherscan";
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={address}
      aria-label={`${text} on ${explorer}, opens in a new tab`}
      className="rounded-sm underline-offset-3 hover:underline hover:decoration-primary"
    >
      {text}
    </a>
  );
}

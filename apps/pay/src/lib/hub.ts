import { CHAIN_SELECTORS } from "@tpl/shared/policy";

/** The hub's CCIP chain selector (Sepolia, also on the local deploy): invoices and refunds on this page live here. */
export const HUB_SELECTOR = BigInt(Object.keys(CHAIN_SELECTORS).find((selector) => CHAIN_SELECTORS[selector] === "Sepolia") ?? "0");

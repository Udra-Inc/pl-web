import { http } from "wagmi";
import { mock } from "wagmi/connectors";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { foundry, sepolia, type AppKitNetwork } from "@reown/appkit/networks";
import { isAddress, type Address } from "viem";
import { ANVIL_RPC_URL, HUB_CHAIN } from "@tpl/shared/contracts";

// Hub chain only for now (Sepolia, D2), or a local Anvil (W4). Base Sepolia joins with the cross-chain increment (C71).
// Wallet connection = Reown AppKit on wagmi 3 (D65): browser wallets + WalletConnect (how custodians connect).
// Both NEXT_PUBLIC_ values are built into the browser bundle. The Reown project ID is public by design; the
// allowed-domains list in the Reown dashboard is what protects it. Reads use NEXT_PUBLIC_SEPOLIA_RPC_URL (else the
// chain's default public RPC); when that fails, AppKit's adapter falls back to Reown's RPC (rpc.walletconnect.org).
export const reownProjectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID ?? "";

const anvil: AppKitNetwork = { ...foundry, rpcUrls: { default: { http: [ANVIL_RPC_URL] } } };
export const networks: [AppKitNetwork, ...AppKitNetwork[]] = HUB_CHAIN === "anvil" ? [anvil] : [sepolia];

/**
 * Test wallet for the Playwright run (W4): only when built with `NEXT_PUBLIC_HUB_CHAIN=anvil` and
 * `NEXT_PUBLIC_E2E_WALLET=1`, never for Sepolia. It is wagmi's `mock` connector: the account comes from the page URL
 * (`?as=0x…`), and signing and sending go to Anvil, which holds the keys of its default accounts. No modal, no keys
 * in the browser.
 */
export const E2E_WALLET = HUB_CHAIN === "anvil" && process.env.NEXT_PUBLIC_E2E_WALLET === "1";

export function e2eAccount(): Address | undefined {
  if (!E2E_WALLET || typeof window === "undefined") return undefined;
  const as = new URLSearchParams(window.location.search).get("as") ?? "";
  return isAddress(as) ? as : undefined;
}

const e2eAs = e2eAccount();

export const wagmiAdapter = new WagmiAdapter({
  projectId: reownProjectId,
  networks,
  ssr: true, // the first render happens on the server, where there is no wallet
  transports:
    HUB_CHAIN === "anvil"
      ? { [foundry.id]: http(ANVIL_RPC_URL) }
      : { [sepolia.id]: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || undefined) },
  connectors: e2eAs ? [mock({ accounts: [e2eAs], features: { reconnect: true } })] : [],
});

export const wagmiConfig = wagmiAdapter.wagmiConfig;

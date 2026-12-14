import { http } from "wagmi";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { sepolia, type AppKitNetwork } from "@reown/appkit/networks";

// Hub chain only for now (Sepolia, D2). Base Sepolia joins with the cross-chain increment (C71).
// Wallet connection = Reown AppKit on wagmi 3 (D65): browser wallets + WalletConnect (how custodians connect).
// Both NEXT_PUBLIC_ values are built into the browser bundle. The Reown project ID is public by design; the
// allowed-domains list in the Reown dashboard is what protects it. Reads use NEXT_PUBLIC_SEPOLIA_RPC_URL (else the
// chain's default public RPC); when that fails, AppKit's adapter falls back to Reown's RPC (rpc.walletconnect.org).
export const reownProjectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID ?? "";
export const networks: [AppKitNetwork, ...AppKitNetwork[]] = [sepolia];

export const wagmiAdapter = new WagmiAdapter({
  projectId: reownProjectId,
  networks,
  ssr: true, // the first render happens on the server, where there is no wallet
  transports: { [sepolia.id]: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || undefined) },
});

export const wagmiConfig = wagmiAdapter.wagmiConfig;

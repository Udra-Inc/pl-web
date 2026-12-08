import { createConfig, http } from "wagmi";
import { sepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

// Hub chain only for now (Sepolia, D2). Base Sepolia joins with the cross-chain increment (C71).
// One connector: the browser wallet (MetaMask, Rabby…). No RainbowKit/AppKit yet (D64).
// NEXT_PUBLIC_SEPOLIA_RPC_URL is inlined at build time; without it viem uses Sepolia's public RPC (rate-limited).
export const wagmiConfig = createConfig({
  chains: [sepolia],
  connectors: [injected()],
  transports: { [sepolia.id]: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL) },
  ssr: true, // the first render happens on the server, where there is no wallet
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}

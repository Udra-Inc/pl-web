"use client";

import { createAppKit } from "@reown/appkit/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { WagmiProvider } from "wagmi";

import { networks, reownProjectId, wagmiAdapter, wagmiConfig } from "@/lib/wagmi";

// The pay app's own wallet modal (W8; same settings as the internal app's, D65, but its own instance and origin, D66).
// Created once per page load, in the browser only: on the server AppKit would try to fetch its
// remote config during prerendering. ConnectButton only calls useAppKit() after mounting, so the order holds.
// Without a project ID the app still renders (CI builds without one) and the button shows a setup notice (D65).
if (typeof window !== "undefined" && reownProjectId) {
  createAppKit({
    adapters: [wagmiAdapter],
    projectId: reownProjectId,
    networks,
    defaultNetwork: networks[0],
    metadata: {
      name: "Udra Treasury Layer",
      description: "Pay an invoice into the treasury's escrow",
      url: window.location.origin, // must be an allowed domain in the Reown dashboard
      icons: [`${window.location.origin}/apple-icon.png`],
    },
    // Browser wallets arrive through EIP-6963 (Coinbase Wallet's extension included); the separate Coinbase / Base
    // Account SDK connectors are off because they send telemetry to Coinbase on page load.
    enableCoinbase: false,
    enableBaseAccount: false,
    // Users bring their own wallets (custodian or browser). Nothing that moves the user's own funds from inside
    // the modal (swap, on-ramp, send, pay), no embedded email/social wallets, no analytics.
    themeMode: "dark",
    themeVariables: { "--w3m-accent": "#ffa552" },
    features: {
      analytics: false,
      email: false,
      socials: false,
      swaps: false,
      onramp: false,
      send: false,
      pay: false,
      receive: false,
    },
  });
}

let browserQueryClient: QueryClient | undefined;

// A new client per server render; one shared client in the browser (Next.js TanStack Query guide).
function getQueryClient() {
  if (typeof window === "undefined") return new QueryClient();
  browserQueryClient ??= new QueryClient();
  return browserQueryClient;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={getQueryClient()}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}

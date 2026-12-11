"use client";

import { useAppKit } from "@reown/appkit/react";
import { useSyncExternalStore } from "react";
import { useConnection, useSwitchChain } from "wagmi";
import { sepolia } from "wagmi/chains";
import { shortAddress } from "@/lib/format";
import { reownProjectId } from "@/lib/wagmi";

const noSubscription = () => () => {};

/** true in the browser after hydration, false during the server render (no state, no effect). */
function useIsClient() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

/** Opens the AppKit wallet modal, shows who is connected, and offers a switch when on the wrong chain (W1, D65). */
export function ConnectButton() {
  const isClient = useIsClient();
  if (!reownProjectId) {
    return (
      <span className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">
        Set NEXT_PUBLIC_REOWN_PROJECT_ID to connect a wallet
      </span>
    );
  }
  // AppKit is created in the browser only (providers.tsx), so its hook must not run on the server.
  if (!isClient) return <ConnectPlaceholder />;
  return <WalletButton />;
}

function ConnectPlaceholder() {
  return (
    <button className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background opacity-50" disabled>
      Connect wallet
    </button>
  );
}

function WalletButton() {
  const { open } = useAppKit();
  const { address, chainId, status } = useConnection();
  const switchChain = useSwitchChain();

  if (status !== "connected" || !address) {
    return (
      <button
        className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        disabled={status === "connecting" || status === "reconnecting"}
        onClick={() => open()}
      >
        Connect wallet
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      {chainId !== sepolia.id && (
        <button
          className="rounded-md bg-amber-500 px-3 py-2 font-medium text-black disabled:opacity-50"
          disabled={switchChain.isPending}
          onClick={() => switchChain.mutate({ chainId: sepolia.id })}
        >
          Switch to Sepolia
        </button>
      )}
      <button className="font-mono underline" onClick={() => open({ view: "Account" })}>
        {shortAddress(address)}
      </button>
      {switchChain.error && <span className="text-red-600">{switchChain.error.message}</span>}
    </div>
  );
}

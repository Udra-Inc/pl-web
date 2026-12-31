"use client";

import { useAppKit } from "@reown/appkit/react";
import { useEffect, useSyncExternalStore } from "react";
import { useConnect, useConnection, useSwitchChain } from "wagmi";
import { HUB_CHAIN_ID } from "@tpl/shared/contracts";
import { shortAddress } from "@tpl/shared/format";
import { E2E_WALLET, reownProjectId } from "@/lib/wagmi";

const noSubscription = () => () => {};

/** true in the browser after hydration, false during the server render (no state, no effect). */
function useIsClient() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

/** Opens the AppKit wallet modal, shows who is connected, and offers a switch when on the wrong chain (W8; copy of the
 * internal app's W1 button, kept separate per D66). `chainId`: the chain this page needs; Base for some invoices. */
export function ConnectButton({ chainId = HUB_CHAIN_ID }: { chainId?: number }) {
  const isClient = useIsClient();
  if (E2E_WALLET) return isClient ? <E2eWallet /> : <ConnectPlaceholder />;
  if (!reownProjectId) {
    return <span className="tag tag-warn">Set NEXT_PUBLIC_REOWN_PROJECT_ID to connect a wallet</span>;
  }
  // AppKit is created in the browser only (providers.tsx), so its hook must not run on the server.
  if (!isClient) return <ConnectPlaceholder />;
  return <WalletButton wanted={chainId} />;
}

function ConnectPlaceholder() {
  return (
    <button className="btn" disabled>
      Connect wallet
    </button>
  );
}

function WalletButton({ wanted }: { wanted: number }) {
  const { open } = useAppKit();
  const { address, chainId, status } = useConnection();
  const switchChain = useSwitchChain();

  if (status !== "connected" || !address) {
    return (
      <button
        className="btn"
        aria-busy={status === "connecting" || status === "reconnecting"}
        disabled={status === "connecting" || status === "reconnecting"}
        onClick={() => open()}
      >
        Connect wallet
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      {chainId !== wanted && (
        <button
          className="btn"
          aria-busy={switchChain.isPending}
          disabled={switchChain.isPending}
          onClick={() => switchChain.mutate({ chainId: wanted })}
        >
          Switch network
        </button>
      )}
      <button className="btn-quiet" onClick={() => open({ view: "Account" })}>
        {shortAddress(address)}
      </button>
      {switchChain.error && <span className="text-destructive">{switchChain.error.message.split("\n")[0]}</span>}
    </div>
  );
}

/** Playwright's wallet (W4, local Anvil only): connects the `?as=` account through wagmi's mock connector, no modal. */
function E2eWallet() {
  const { address, status } = useConnection();
  const { connectors, mutate: connect } = useConnect();
  const mock = connectors.find((c) => c.id === "mock");
  useEffect(() => {
    if (mock && status === "disconnected") connect({ connector: mock });
  }, [mock, status, connect]);
  if (!mock) return <span className="tag tag-warn">E2E wallet: add ?as=0x… to the URL</span>;
  return (
    <span className="font-mono text-sm" data-testid="e2e-wallet">
      {address ? shortAddress(address) : "connecting…"}
    </span>
  );
}

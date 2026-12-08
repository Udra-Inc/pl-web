"use client";

import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { sepolia } from "wagmi/chains";
import { shortAddress } from "@/lib/format";

/** Connect the browser wallet, show who is connected, and offer a switch when on the wrong chain (W1). */
export function ConnectButton() {
  const { address, chainId, status } = useConnection();
  const connectors = useConnectors();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();

  if (status !== "connected" || !address) {
    const wallet = connectors[0];
    return (
      <div className="flex items-center gap-3">
        <button
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          disabled={!wallet || connect.isPending}
          onClick={() => wallet && connect.mutate({ connector: wallet })}
        >
          {connect.isPending ? "Connecting…" : "Connect wallet"}
        </button>
        {connect.error && <span className="text-sm text-red-600">{connect.error.message}</span>}
      </div>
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
      <span className="font-mono">{shortAddress(address)}</span>
      <button className="underline" onClick={() => disconnect.mutate()}>
        Disconnect
      </button>
    </div>
  );
}

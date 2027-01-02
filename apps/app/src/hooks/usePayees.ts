"use client";

import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { getAbiItem } from "viem";
import { useBlock, usePublicClient } from "wagmi";

import { byChainOrder } from "@/lib/logs";
import { loadCache, nextCache, saveCache, ScanError, type ScanProgress, scanRanges, scanStart } from "@/lib/logScan";
import { currentPayees, type PayeeEvent } from "@/lib/payees";
import { HUB_CHAIN_ID, REFRESH_MS, RPC_LABEL } from "@tpl/shared/contracts";
import { deployBlock, policyEngineAbi, policyEngineAddress } from "@tpl/shared/generated";

const PAYEE_REFRESH_MS = 60_000; // payees change rarely (time-locked); events cost more to read than a call
const ENGINE = policyEngineAddress[HUB_CHAIN_ID];
const CACHE_KEY = `tpl:payee-logs:v1:${HUB_CHAIN_ID}:${ENGINE.toLowerCase()}`;
const PAYEE_EVENTS = [getAbiItem({ abi: policyEngineAbi, name: "PayeeAdded" }), getAbiItem({ abi: policyEngineAbi, name: "PayeeRemoved" })] as const;

type PayeeLog = PayeeEvent & { blockNumber: bigint; logIndex: number };

function isPayeeLog(x: unknown): x is PayeeLog {
  if (!x || typeof x !== "object") return false;
  const log = x as Record<string, unknown>;
  return (
    (log.kind === "added" || log.kind === "removed") &&
    typeof log.blockNumber === "bigint" &&
    typeof log.logIndex === "number" &&
    typeof log.payee === "string" &&
    typeof log.chainSelector === "bigint"
  );
}

// Progress of the running scan, shared by every component that shows payees (one query, several readers).
let progress: ScanProgress | null = null;
const listeners = new Set<() => void>();
function setProgress(next: ScanProgress | null) {
  progress = next;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function browserStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined; // blocked storage (privacy settings, some embedded browsers)
  }
}

/**
 * The engine's payees, rebuilt from PayeeAdded / PayeeRemoved events since the deploy block (W2), plus the latest
 * block (its timestamp is "now" for the activation check, the clock the engine uses). W3a: one call per block range
 * for both events, three ranges at a time, each retried, and a browser cache so a return visit only reads new blocks.
 */
export function usePayees() {
  const client = usePublicClient({ chainId: HUB_CHAIN_ID });
  const block = useBlock({ chainId: HUB_CHAIN_ID, query: { refetchInterval: REFRESH_MS } });
  const latest = block.data?.number;
  const scanProgress = useSyncExternalStore(
    subscribe,
    () => progress,
    () => null,
  );

  const payees = useQuery({
    queryKey: ["payees", HUB_CHAIN_ID, ENGINE],
    enabled: Boolean(client) && latest !== undefined,
    refetchInterval: PAYEE_REFRESH_MS,
    retry: 1, // each block range already retries on its own
    queryFn: async () => {
      if (!client || latest === undefined) return [];
      const storage = browserStorage();
      const cache = loadCache(storage, CACHE_KEY, isPayeeLog);
      const from = scanStart(cache, deployBlock[HUB_CHAIN_ID]);
      try {
        const fresh = await scanRanges(
          from,
          latest,
          async (fromBlock, toBlock) => {
            const logs = await client.getLogs({ address: ENGINE, events: PAYEE_EVENTS, fromBlock, toBlock, strict: true });
            return logs.map((log): PayeeLog => {
              const at = { blockNumber: log.blockNumber, logIndex: log.logIndex };
              if (log.eventName === "PayeeAdded") {
                const { chainSelector, payee, activatesAt, labelHash } = log.args;
                return { kind: "added", chainSelector, payee, activatesAt, labelHash, ...at };
              }
              const { chainSelector, payee } = log.args;
              return { kind: "removed", chainSelector, payee, ...at };
            });
          },
          { onProgress: setProgress },
        );
        const updated = nextCache(cache, fresh, from, latest);
        saveCache(storage, CACHE_KEY, updated);
        const recent = fresh.filter((log) => log.blockNumber > updated.safeTo);
        return currentPayees([...updated.logs, ...recent].sort(byChainOrder));
      } catch (e) {
        if (e instanceof ScanError) throw new Error(`Could not read payee events from ${RPC_LABEL} (${e.message})`);
        throw e;
      } finally {
        setProgress(null);
      }
    },
  });

  return { payees, block, scanProgress };
}

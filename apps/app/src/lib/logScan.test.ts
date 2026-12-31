import { describe, expect, it, vi } from "vitest";
import { loadCache, nextCache, REORG_DEPTH, saveCache, scanRanges, scanStart, shortReason, type ChainLog } from "./logScan";

const noWait = async () => {};
type Log = ChainLog & { kind: string; payee: string };
const log = (blockNumber: bigint, logIndex = 0): Log => ({ blockNumber, logIndex, kind: "added", payee: "0xabc" });
const isLog = (x: unknown): x is Log => !!x && typeof (x as Log).blockNumber === "bigint" && typeof (x as Log).logIndex === "number";

describe("scanRanges", () => {
  it("reads every range once, in order, and reports progress", async () => {
    const fetchRange = vi.fn(async (from: bigint) => [log(from)]);
    const onProgress = vi.fn();
    const logs = await scanRanges(0n, 24n, fetchRange, { step: 10n, wait: noWait, onProgress });
    expect(logs.map((l) => l.blockNumber)).toEqual([0n, 10n, 20n]);
    expect(fetchRange).toHaveBeenCalledTimes(3);
    expect(onProgress).toHaveBeenLastCalledWith({ done: 3, total: 3 });
  });

  it("retries a failing range on its own, then succeeds", async () => {
    let failures = 0;
    const fetchRange = vi.fn(async (from: bigint) => {
      if (from === 10n && failures++ < 2) throw new Error("429 Too Many Requests");
      return [log(from)];
    });
    const logs = await scanRanges(0n, 29n, fetchRange, { step: 10n, wait: noWait });
    expect(logs).toHaveLength(3);
    expect(fetchRange).toHaveBeenCalledTimes(5); // 3 ranges + 2 retries of the middle one
  });

  it("gives up after the retries and names the range and the reason, never the URL", async () => {
    const fetchRange = vi.fn(async (from: bigint) => {
      if (from === 10n) throw new Error("pruned history unavailable\nURL: https://sepolia.infura.io/v3/SECRET");
      return [];
    });
    await expect(scanRanges(0n, 29n, fetchRange, { step: 10n, wait: noWait })).rejects.toThrow("blocks 10–19: pruned history unavailable");
    await expect(scanRanges(0n, 29n, fetchRange, { step: 10n, wait: noWait })).rejects.not.toThrow(/SECRET/);
  });

  it("never runs more than `concurrency` reads at once", async () => {
    let running = 0;
    let peak = 0;
    const fetchRange = async () => {
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return [];
    };
    await scanRanges(0n, 99n, fetchRange, { step: 10n, concurrency: 3, wait: noWait });
    expect(peak).toBe(3);
  });
});

describe("cache", () => {
  it("a return visit only asks for blocks after the cached part", () => {
    expect(scanStart(null, 100n)).toBe(100n);
    expect(scanStart({ safeTo: 5_000n, logs: [] }, 100n)).toBe(5_001n);
  });

  it("keeps only logs at least REORG_DEPTH deep; newer ones are read again next time", () => {
    const latest = 1_000n;
    const deep = log(latest - REORG_DEPTH);
    const recent = log(latest - REORG_DEPTH + 1n);
    const cache = nextCache(null, [deep, recent], 0n, latest);
    expect(cache.safeTo).toBe(latest - REORG_DEPTH);
    expect(cache.logs).toEqual([deep]);
    expect(scanStart(cache, 0n)).toBe(recent.blockNumber); // the recent block is scanned again
  });

  it("round-trips through storage with bigints intact, and ignores anything odd", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    saveCache(storage, "k", { safeTo: 123n, logs: [log(100n, 2)] });
    expect(loadCache(storage, "k", isLog)).toEqual({ safeTo: 123n, logs: [log(100n, 2)] });
    store.set("k", JSON.stringify({ v: 1, safeTo: "123", logs: [{ blockNumber: 5 }] }));
    expect(loadCache(storage, "k", isLog)).toBeNull();
    store.set("k", "not json");
    expect(loadCache(storage, "k", isLog)).toBeNull();
    expect(loadCache(undefined, "k", isLog)).toBeNull();
  });
});

describe("shortReason", () => {
  it("prefers viem's short message and strips URLs", () => {
    expect(shortReason({ shortMessage: "HTTP request failed.", message: "long" })).toBe("HTTP request failed.");
    expect(shortReason(new Error("bad at https://x.io/v3/KEY now"))).toBe("bad at [rpc] now");
  });

  it("leaves out the request viem lists after the first line", () => {
    const message = "HTTP request failed.\n\nStatus: 401\nURL: https://rpc.example/v3/KEY\nRequest body: {}";
    expect(shortReason(new Error(message))).toBe("HTTP request failed.");
  });

  it("keeps the reason a revert gives on the next line", () => {
    const shortMessage = 'The contract function "execute" reverted with the following reason:\nOVER_BUCKET';
    expect(shortReason({ shortMessage })).toBe('The contract function "execute" reverted with the following reason: OVER_BUCKET');
  });
});

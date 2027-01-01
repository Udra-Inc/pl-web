import { blockRanges, LOG_RANGE_BLOCKS } from "./logs";

/**
 * Reading event history in pieces (W3a). The payee list is rebuilt from engine events since the deploy block, a range
 * that grows every day; reading it all on every visit took ~50 s on Sepolia and failed on RPCs that prune old logs.
 * So: a few ranges at a time, each retried on its own, and a cache so the next visit only reads new blocks.
 */

/** Blocks near the head can still be replaced (a reorg); they are always read again, never cached. */
export const REORG_DEPTH = 64n;
const CONCURRENCY = 3;
const RETRIES = 2;
const RETRY_BASE_MS = 1_000;

export type ChainLog = { blockNumber: bigint; logIndex: number };
export type ScanCache<T extends ChainLog> = { safeTo: bigint; logs: T[] };
export type ScanProgress = { done: number; total: number };

/** Where to start, given what is cached: the block after the cached part, or the deploy block. */
export function scanStart<T extends ChainLog>(cache: ScanCache<T> | null, deployBlock: bigint): bigint {
  return cache && cache.safeTo >= deployBlock ? cache.safeTo + 1n : deployBlock;
}

/** What to keep after a scan: logs at least REORG_DEPTH blocks deep; everything newer is read again next time. */
export function nextCache<T extends ChainLog>(previous: ScanCache<T> | null, fresh: T[], from: bigint, latest: bigint): ScanCache<T> {
  const deep = latest - REORG_DEPTH;
  const safeTo = deep > from - 1n ? deep : from - 1n;
  return { safeTo, logs: [...(previous?.logs ?? []), ...fresh.filter((log) => log.blockNumber <= safeTo)] };
}

/**
 * What went wrong in one line, without any URL (an RPC URL can carry its API key). viem's full message also lists the
 * request it sent, thousands of characters long. "…for the following reason:" keeps the line after it: that is the reason.
 */
export function shortReason(e: unknown): string {
  const raw = e && typeof e === "object" && "shortMessage" in e && typeof e.shortMessage === "string" ? e.shortMessage : e instanceof Error ? e.message : String(e);
  const [first = "", ...rest] = raw.split("\n").map((line) => line.trim());
  const reason = first.endsWith(":") ? `${first} ${rest.find((line) => line !== "") ?? ""}` : first;
  return reason.replace(/https?:\/\/\S+/g, "[rpc]").trim() || "unknown error";
}

export class ScanError extends Error {
  constructor(
    readonly from: bigint,
    readonly to: bigint,
    readonly reason: string,
  ) {
    super(`blocks ${from}–${to}: ${reason}`);
    this.name = "ScanError";
  }
}

/**
 * Reads [from, to] in ranges of `step` blocks, `concurrency` at a time; a failing range is retried `retries` times
 * (1 s, 2 s), then the whole scan fails with the range and the reason. Results come back in range order.
 */
export async function scanRanges<T>(
  from: bigint,
  to: bigint,
  fetchRange: (from: bigint, to: bigint) => Promise<T[]>,
  options: {
    step?: bigint;
    concurrency?: number;
    retries?: number;
    wait?: (ms: number) => Promise<unknown>;
    onProgress?: (progress: ScanProgress) => void;
  } = {},
): Promise<T[]> {
  const { step = LOG_RANGE_BLOCKS, concurrency = CONCURRENCY, retries = RETRIES, onProgress } = options;
  const wait = options.wait ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const ranges = blockRanges(from, to, step);
  const results: T[][] = new Array(ranges.length);
  let next = 0;
  let done = 0;
  onProgress?.({ done, total: ranges.length });

  async function readOne(index: number) {
    const [start, end] = ranges[index];
    for (let attempt = 0; ; attempt++) {
      try {
        results[index] = await fetchRange(start, end);
        break;
      } catch (e) {
        if (attempt >= retries) throw new ScanError(start, end, shortReason(e));
        await wait(RETRY_BASE_MS * 2 ** attempt);
      }
    }
    onProgress?.({ done: ++done, total: ranges.length });
  }

  async function worker() {
    while (next < ranges.length) await readOne(next++);
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, ranges.length) }, worker));
  return results.flat();
}

// ---------- browser cache (localStorage; public chain data, so nothing secret is stored) ----------

const CACHE_VERSION = 1;

type Stored = { v: number; safeTo: string; logs: unknown[] };

/** Bigints don't survive JSON: they are written as `"123n"` strings and read back. */
function encode(value: unknown): unknown {
  if (typeof value === "bigint") return `${value}n`;
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
  return value;
}
function decode(value: unknown): unknown {
  if (typeof value === "string" && /^\d+n$/.test(value)) return BigInt(value.slice(0, -1));
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decode(v)]));
  return value;
}

export function loadCache<T extends ChainLog>(storage: Pick<Storage, "getItem"> | undefined, key: string, isLog: (x: unknown) => x is T): ScanCache<T> | null {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Stored;
    if (stored.v !== CACHE_VERSION || !/^\d+$/.test(stored.safeTo) || !Array.isArray(stored.logs)) return null;
    const logs = stored.logs.map(decode);
    if (!logs.every(isLog)) return null; // anything odd: read from scratch rather than trust it
    return { safeTo: BigInt(stored.safeTo), logs };
  } catch {
    return null;
  }
}

export function saveCache<T extends ChainLog>(storage: Pick<Storage, "setItem"> | undefined, key: string, cache: ScanCache<T>): void {
  try {
    storage?.setItem(key, JSON.stringify({ v: CACHE_VERSION, safeTo: cache.safeTo.toString(), logs: cache.logs.map(encode) } satisfies Stored));
  } catch {
    // full or blocked storage: the next visit simply reads everything again
  }
}

import { describe, expect, it, vi } from "vitest";
import { SENT } from "../molecules/Toasts";
import { mined, runTransaction } from "./transaction";

const HASH = "0xabc" as const;
const chain = (status: string) => ({ waitForTransactionReceipt: vi.fn(async () => ({ status, logs: [1] })) });

function screen() {
  const log: string[] = [];
  const toast = {
    update: (text: string) => log.push(`update ${text}`),
    done: (text: string) => log.push(`done ${text}`),
    fail: (text: string) => log.push(`fail ${text}`),
  };
  return {
    log,
    lock: { current: false },
    startToast: (text?: string) => {
      log.push(`start ${text ?? "default"}`);
      return toast;
    },
    setBusy: (busy: boolean) => log.push(`busy ${busy}`),
    setError: (error: string | null) => log.push(`error ${error}`),
  };
}

describe("runTransaction", () => {
  it("locks, follows the request, and unlocks", async () => {
    const page = screen();
    await runTransaction(page, { failed: "Not paid." }, async (tx) => {
      const receipt = await tx.confirm(chain("success"), HASH, "reverted");
      expect(receipt.logs).toEqual([1]);
      tx.done("Paid.");
    });
    expect(page.log).toEqual(["busy true", "error null", "start default", `update ${SENT}`, "done Paid.", "busy false"]);
    expect(page.lock.current).toBe(false);
  });

  it("popup rejected: nothing was sent, the reason is shown, and the form works again", async () => {
    const page = screen();
    await runTransaction(page, { failed: "Not paid." }, async () => {
      throw Object.assign(new Error("long text"), { shortMessage: "User rejected the request." });
    });
    expect(page.log).toEqual(["busy true", "error null", "start default", "error User rejected the request.", "fail Not paid.", "busy false"]);
    await runTransaction(page, { failed: "Not paid." }, async (tx) => tx.done("Paid."));
    expect(page.log.at(-2)).toBe("done Paid.");
  });

  it("failed on-chain: never says done", async () => {
    const page = screen();
    await runTransaction(page, { failed: "Not paid." }, async (tx) => {
      await tx.confirm(chain("reverted"), HASH, "execute reverted: nothing was paid");
      tx.done("Paid.");
    });
    expect(page.log.filter((line) => line.startsWith("done"))).toEqual([]);
    expect(page.log).toContain("error execute reverted: nothing was paid");
  });

  it("double click: the second one does nothing, not even a message", async () => {
    const page = screen();
    let answer = () => {};
    const steps = vi.fn(() => new Promise<void>((resolve) => (answer = resolve)));
    const first = runTransaction(page, { failed: "" }, steps);
    await runTransaction(page, { failed: "" }, steps);
    expect(steps).toHaveBeenCalledTimes(1);
    expect(page.log.filter((line) => line.startsWith("start"))).toHaveLength(1);
    answer();
    await first;
    expect(page.lock.current).toBe(false);
  });

  it("never shows an RPC address, which can hold a key", async () => {
    const page = screen();
    await runTransaction(page, { failed: "" }, async () => {
      throw new Error("bad answer from https://rpc.example/v3/KEY");
    });
    expect(page.log.join()).not.toContain("KEY");
  });
});

describe("mined", () => {
  it("passes the receipt on, or fails with the given text", async () => {
    await expect(mined(chain("success"), HASH, "x")).resolves.toMatchObject({ status: "success" });
    await expect(mined(chain("reverted"), HASH, "The approval failed on-chain.")).rejects.toThrow("The approval failed on-chain.");
  });
});

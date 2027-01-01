import { shortReason } from "@tpl/shared/errors";

import { type Progress, SENT } from "../molecules/Toasts";

type Hash = `0x${string}`;
/** The one thing we need from viem's client, so that this package stays free of wallet and chain libraries. */
type Client<R> = { waitForTransactionReceipt: (args: { hash: Hash }) => Promise<R> };

/** Waits until the chain has the transaction. One that failed there is an error, with `failure` as its message. */
export async function mined<R extends { status: string }>(client: Client<R>, hash: Hash, failure: string): Promise<R> {
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(failure);
  return receipt;
}

export type Transaction = Progress & {
  /** The wallet has sent it: say so, then wait as `mined` does. */
  confirm: <R extends { status: string }>(client: Client<R>, hash: Hash, failure: string) => Promise<R>;
};

export type RunOptions = {
  /** The first message; without it, "check your wallet". */
  start?: string;
  /** The last message when it goes wrong. The reason itself is shown next to the button. */
  failed: string;
};

type Screen = {
  lock: { current: boolean };
  startToast: (text?: string) => Progress;
  setBusy: (busy: boolean) => void;
  setError: (error: string | null) => void;
};

/**
 * One request to the wallet and the chain, from click to answer. The lock is taken before anything else, so a second
 * click does nothing even before React has drawn the disabled button; it is always given back, whatever happens.
 */
export async function runTransaction(
  { lock, startToast, setBusy, setError }: Screen,
  { start, failed }: RunOptions,
  steps: (tx: Transaction) => Promise<void>,
) {
  if (lock.current) return;
  lock.current = true;
  setBusy(true);
  setError(null);
  const progress = startToast(start);
  try {
    await steps({
      ...progress,
      confirm: (client, hash, failure) => {
        progress.update(SENT);
        return mined(client, hash, failure);
      },
    });
  } catch (e) {
    setError(shortReason(e));
    progress.fail(failed);
  } finally {
    lock.current = false;
    setBusy(false);
  }
}

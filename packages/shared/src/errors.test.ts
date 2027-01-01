import { describe, expect, it } from "vitest";
import { shortReason } from "./errors";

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

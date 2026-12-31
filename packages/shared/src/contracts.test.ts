import { zeroAddress } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HUB_SELECTOR, SPOKE_SELECTOR } from "./policy";

const ADDRESS = "0xA8d23b1029D1a6d6780eF0A96C017C0617C0a3fF";
const UNKNOWN_SELECTOR = 5009297550715157269n; // Ethereum mainnet: not a chain the app pays on

/** HUB_CHAIN is read when the module loads, so each build is a fresh import. */
async function build(hubChain: "sepolia" | "anvil") {
  vi.stubEnv("NEXT_PUBLIC_HUB_CHAIN", hubChain);
  vi.resetModules();
  return import("./contracts");
}

describe("explorerAddress", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("links a Sepolia address to Etherscan", async () => {
    const { explorerAddress } = await build("sepolia");
    expect(explorerAddress(ADDRESS, HUB_SELECTOR)).toBe(`https://sepolia.etherscan.io/address/${ADDRESS}`);
  });

  it("links a Base Sepolia address to Basescan", async () => {
    const { explorerAddress } = await build("sepolia");
    expect(explorerAddress(ADDRESS, SPOKE_SELECTOR)).toBe(`https://sepolia.basescan.org/address/${ADDRESS}`);
  });

  it("has no link for another chain", async () => {
    const { explorerAddress } = await build("sepolia");
    expect(explorerAddress(ADDRESS, UNKNOWN_SELECTOR)).toBeUndefined();
  });

  it("has no link for the zero address", async () => {
    const { explorerAddress } = await build("sepolia");
    expect(explorerAddress(zeroAddress, HUB_SELECTOR)).toBeUndefined();
    expect(explorerAddress(zeroAddress, SPOKE_SELECTOR)).toBeUndefined();
  });

  it("has no link in a local build", async () => {
    const local = await build("anvil");
    expect(local.HUB_CHAIN).toBe("anvil");
    expect(local.explorerAddress(ADDRESS, HUB_SELECTOR)).toBeUndefined();
    expect(local.explorerAddress(ADDRESS, SPOKE_SELECTOR)).toBeUndefined();
  });
});

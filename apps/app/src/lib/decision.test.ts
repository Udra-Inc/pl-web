import { stringToHex, zeroHash, type Address } from "viem";
import { describe, expect, it } from "vitest";
import { assignDetail, decisionDigest, type Decision } from "./decision";

// The same frozen vectors as pl-backend's `decision.spec.ts`: read from the deployed Escrow's `decisionDigest`
// (pl-contracts ec899a1, local Anvil deploy by DeployHub, chain 31337) on 2026-12-19.
const CHAIN = 31337;
const ESCROW: Address = "0x68B1D87F95878fE05B998F19b66F4baba5De1aed";
const APPROVER_6: Address = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
const APPROVER_7: Address = "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955";
const CUSTOMER: Address = "0xFABB0ac9d68B0B445fB7357272Ff202C5651694a";
const DEADLINE = 1_800_003_600n;

describe("Decision EIP-712 (matches the Escrow)", () => {
  it("CLEAR", () => {
    const decision: Decision = { entryId: 9n, action: "CLEAR", detail: zeroHash, checker: APPROVER_6, nonce: 0n, deadline: DEADLINE };
    expect(decisionDigest(ESCROW, CHAIN, decision)).toBe("0x115213d3f73c9c45cdf2f42807b8d1c7254f64a60779fa7129dd511a7e5e596f");
  });

  it("REJECT with a reason", () => {
    const decision: Decision = {
      entryId: 7n,
      action: "REJECT",
      detail: stringToHex("PAYER_NOT_ALLOWED", { size: 32 }),
      checker: APPROVER_6,
      nonce: 42n,
      deadline: DEADLINE,
    };
    expect(decisionDigest(ESCROW, CHAIN, decision)).toBe("0x7a8a17fd85edb10af2328b5b95d646a9c4a2045b670d145a24258a24212d5fe5");
  });

  it("ASSIGN, whose detail is keccak256(abi.encode(invoiceId, payer))", () => {
    const detail = assignDetail(5n, CUSTOMER);
    expect(detail).toBe("0x18faf68b727b296f7cd9d0b53daa1863d80daeca0d2b2f218cf5da65c0dd74d9");
    const decision: Decision = { entryId: 3n, action: "ASSIGN", detail, checker: APPROVER_7, nonce: 1n, deadline: DEADLINE };
    expect(decisionDigest(ESCROW, CHAIN, decision)).toBe("0xfc546a55e531d6dd2d11e088dc088139ddb4754441d256873132a5df2127c670");
  });
});

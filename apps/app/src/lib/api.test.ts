import { describe, expect, it, vi } from "vitest";
import { ApiError, approvalsText, createApi, errorMessage, shareProposal } from "./api";
import { approvalPackage, parseApprovalList, proposalPackage, toJson, transferCall, type Proposal } from "./proposal";

const BASE = "https://api.example";
const MODULE = "0x9A676e781A523b5d0C0e43731313A708CB607508";
const CALLS = [transferCall("0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", 1_000_000n)];
const PROPOSAL: Proposal = {
  intentHash: "0xfab247b2ff36df50c5155ffe5f49d4ff5897bb73c84e9f6b1474e097ac58175f",
  role: "0x4f50455241544f52000000000000000000000000000000000000000000000000",
  proposer: "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
  nonce: 42n,
  deadline: 2_000_000_000n,
};
const PKG = proposalPackage(MODULE, 31337, CALLS, PROPOSAL);
const APPROVAL = approvalPackage({
  approval: { proposalId: PKG.proposalId, intentHash: PROPOSAL.intentHash, approver: "0x976EA74026E726554dB657fA54763abd0C3a0aa9", nonce: 7n, deadline: 2_000_000_000n },
  signature: `0x${"11".repeat(65)}`,
});
/** What the API answers: the packages in their copy/paste JSON form (uint256 as decimal strings). */
const VIEW = { package: JSON.parse(toJson(PKG)), status: "OPEN", approvals: [JSON.parse(toJson(APPROVAL))], createdAt: "2026-12-16T10:00:00.000Z" };

function answer(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("createApi", () => {
  it("lists open proposals and parses every package (bigints back as bigints)", async () => {
    const fetchFn = vi.fn(async () => answer(200, [VIEW]));
    const [stored] = await createApi(BASE, fetchFn).listOpen();
    expect(fetchFn).toHaveBeenCalledWith(`${BASE}/proposals?status=OPEN`, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(stored.package).toEqual(PKG);
    expect(stored.approvals).toEqual([APPROVAL]);
    expect(stored.status).toBe("OPEN");
  });

  it("posts packages as JSON to the right paths", async () => {
    const fetchFn = vi.fn(async () => answer(201, VIEW));
    const client = createApi(BASE, fetchFn);
    await client.postProposal(PKG);
    await client.postApproval(PKG.proposalId, APPROVAL);
    expect(fetchFn).toHaveBeenNthCalledWith(1, `${BASE}/proposals`, expect.objectContaining({ method: "POST", body: toJson(PKG), headers: { "content-type": "application/json" } }));
    expect(fetchFn).toHaveBeenNthCalledWith(2, `${BASE}/proposals/${PKG.proposalId}/approvals`, expect.objectContaining({ method: "POST", body: toJson(APPROVAL) }));
  });

  it("turns a refusal into the service's own words", async () => {
    const fetchFn = vi.fn(async () => answer(403, { statusCode: 403, message: "The signer is not an APPROVER member" }));
    await expect(createApi(BASE, fetchFn).postApproval(PKG.proposalId, APPROVAL)).rejects.toEqual(
      new ApiError("The signature service refused this signer: The signer is not an APPROVER member", 403),
    );
  });

  it("reports an unreachable service as status 0, with the copy-and-paste way out", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(createApi(BASE, fetchFn).listOpen()).rejects.toMatchObject({ status: 0, message: expect.stringContaining("use copy and paste") });
  });

  it("refuses an answer that isn't a valid package (the service is untrusted)", async () => {
    const tampered = { ...VIEW, package: { ...VIEW.package, proposalId: "0x1234" } };
    const fetchFn = vi.fn(async () => answer(200, [tampered]));
    await expect(createApi(BASE, fetchFn).listOpen()).rejects.toThrow(/bad package/);
    await expect(createApi(BASE, vi.fn(async () => answer(200, { hello: 1 }))).listOpen()).rejects.toThrow(/unreadable/);
  });
});

describe("errorMessage", () => {
  it("joins Nest's message list and hides details where they don't help", () => {
    expect(errorMessage(422, { message: ["The approval has expired", "The approval is for another proposal"] })).toBe(
      "The signature service refused it: The approval has expired; The approval is for another proposal",
    );
    expect(errorMessage(502, { message: "Chain read failed, try again shortly" })).toBe("The signature service couldn't read the chain: try again shortly");
    expect(errorMessage(500, undefined)).toBe("The signature service failed (HTTP 500)");
  });
});

describe("shareProposal", () => {
  const lagging = new ApiError("The signature service refused it: The proposal is NONE on-chain, not OPEN", 422);

  it("retries while the API's RPC hasn't seen the propose block yet, then succeeds", async () => {
    const postProposal = vi.fn().mockRejectedValueOnce(lagging).mockRejectedValueOnce(lagging).mockResolvedValueOnce(undefined);
    const wait = vi.fn(async () => {});
    await shareProposal({ postProposal } as never, PKG, wait);
    expect(postProposal).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(2);
  });

  it("gives up after 4 tries", async () => {
    const postProposal = vi.fn().mockRejectedValue(lagging);
    await expect(shareProposal({ postProposal } as never, PKG, async () => {})).rejects.toBe(lagging);
    expect(postProposal).toHaveBeenCalledTimes(4);
  });

  it("treats 'already saved' as done and doesn't retry other refusals", async () => {
    await expect(shareProposal({ postProposal: vi.fn().mockRejectedValue(new ApiError("Already saved", 409)) } as never, PKG)).resolves.toBeUndefined();
    const other = new ApiError("The signature service refused it: Wrong chain: 1", 422);
    const postProposal = vi.fn().mockRejectedValue(other);
    await expect(shareProposal({ postProposal } as never, PKG, async () => {})).rejects.toBe(other);
    expect(postProposal).toHaveBeenCalledTimes(1);
  });
});

describe("approvalsText", () => {
  it("is what the Execute panel's parser reads back", () => {
    const stored = { package: PKG, status: "OPEN", approvals: [APPROVAL, APPROVAL], createdAt: "" };
    expect(parseApprovalList(approvalsText(stored))).toEqual([APPROVAL, APPROVAL]);
  });
});

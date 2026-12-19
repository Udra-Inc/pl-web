import { describe, expect, it, vi } from "vitest";
import { keccak256 } from "viem";
import { ApiError, approvalsText, createApi, documentErrorMessage, errorMessage, shareProposal, uploadInvoiceDocument } from "./api";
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

describe("invoice documents (B2)", () => {
  const PDF = new TextEncoder().encode("%PDF-1.7\ninvoice 7");
  const HASH = keccak256(PDF);
  const TOKEN = "N8QhY63N9h-AGPWGqtnT1BKiW0C72XIn_Q8rBf5ANt4";
  const STORED = { invoiceId: "7", docHash: HASH, contentType: "application/pdf", size: PDF.length, token: TOKEN, path: `/documents/${TOKEN}` };
  const notYet = new ApiError("The service can't see this invoice on-chain: Invoice 7 does not exist", 404);

  it("posts the raw bytes with their own Content-Type and parses the link", async () => {
    const fetchFn = vi.fn(async () => answer(201, STORED));
    const stored = await createApi(BASE, fetchFn).uploadDocument(7n, PDF, "application/pdf");
    expect(stored).toEqual({ invoiceId: 7n, docHash: HASH, token: TOKEN });
    expect(fetchFn).toHaveBeenCalledWith(`${BASE}/invoices/7/document`, expect.objectContaining({ method: "POST", headers: { "content-type": "application/pdf" } }));
  });

  it("refuses an answer without a well-formed token or hash (the service is untrusted)", async () => {
    for (const bad of [{ ...STORED, token: "short" }, { ...STORED, docHash: "0x12" }, { ...STORED, invoiceId: 7 }]) {
      await expect(createApi(BASE, vi.fn(async () => answer(201, bad))).uploadDocument(7n, PDF, "application/pdf")).rejects.toThrow(/unreadable/);
    }
  });

  it("words refusals for documents", async () => {
    expect(documentErrorMessage(422, { message: ["The file does not match invoice 7's document hash"] })).toBe(
      "The service refused the document: The file does not match invoice 7's document hash",
    );
    expect(documentErrorMessage(413, { message: "Payload Too Large" })).toBe("The file is over the service's 10 MB limit: Payload Too Large");
    expect(documentErrorMessage(502, { message: "x" })).toBe("The signature service couldn't read the chain: try again shortly");
  });

  it("retries while the API's RPC doesn't see the new invoice, then checks the hash it reports", async () => {
    const uploadDocument = vi.fn().mockRejectedValueOnce(notYet).mockResolvedValueOnce({ invoiceId: 7n, docHash: HASH, token: TOKEN });
    const wait = vi.fn(async () => {});
    await expect(uploadInvoiceDocument({ uploadDocument } as never, 7n, PDF, "application/pdf", HASH, wait)).resolves.toMatchObject({ token: TOKEN });
    expect(uploadDocument).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledTimes(1);
  });

  it("gives up after 4 tries and never retries other refusals", async () => {
    const lagging = vi.fn().mockRejectedValue(notYet);
    await expect(uploadInvoiceDocument({ uploadDocument: lagging } as never, 7n, PDF, "application/pdf", HASH, async () => {})).rejects.toBe(notYet);
    expect(lagging).toHaveBeenCalledTimes(4);
    const mismatch = new ApiError("The service refused the document: The file does not match invoice 7's document hash", 422);
    const refused = vi.fn().mockRejectedValue(mismatch);
    await expect(uploadInvoiceDocument({ uploadDocument: refused } as never, 7n, PDF, "application/pdf", HASH, async () => {})).rejects.toBe(mismatch);
    expect(refused).toHaveBeenCalledTimes(1);
  });

  it("refuses a link for a different document or invoice than the one sent", async () => {
    const other = vi.fn().mockResolvedValue({ invoiceId: 7n, docHash: keccak256(new Uint8Array([1])), token: TOKEN });
    await expect(uploadInvoiceDocument({ uploadDocument: other } as never, 7n, PDF, "application/pdf", HASH)).rejects.toThrow(/different document/);
    const wrongId = vi.fn().mockResolvedValue({ invoiceId: 8n, docHash: HASH, token: TOKEN });
    await expect(uploadInvoiceDocument({ uploadDocument: wrongId } as never, 7n, PDF, "application/pdf", HASH)).rejects.toThrow(/different document/);
  });
});

describe("escrow decisions (B3)", () => {
  const DIGEST = `0x${"ab".repeat(32)}`;
  const PACKAGE = {
    kind: "tpl-decision",
    version: 1,
    chainId: 31337,
    escrow: "0x68B1D87F95878fE05B998F19b66F4baba5De1aed",
    signed: {
      decision: { entryId: "7", action: "CLEAR", detail: `0x${"00".repeat(32)}`, checker: "0x976EA74026E726554dB657fA54763abd0C3a0aa9", nonce: "1", deadline: "1800003600" },
      signature: `0x${"11".repeat(65)}`,
    },
  };

  it("lists open decisions and parses each package (bigints back as bigints)", async () => {
    const fetchFn = vi.fn(async () => answer(200, [{ digest: DIGEST, package: PACKAGE, status: "OPEN", createdAt: "2026-12-19T00:00:00Z" }]));
    const [stored] = await createApi(BASE, fetchFn).listOpenDecisions();
    expect(fetchFn).toHaveBeenCalledWith(`${BASE}/decisions?status=OPEN`, expect.anything());
    expect(stored!.package.signed.decision).toMatchObject({ entryId: 7n, action: "CLEAR", nonce: 1n });
  });

  it("refuses a malformed decision from the service (it is untrusted)", async () => {
    const bad = { ...PACKAGE, signed: { ...PACKAGE.signed, decision: { ...PACKAGE.signed.decision, action: "SEND" } } };
    await expect(createApi(BASE, vi.fn(async () => answer(200, [{ digest: DIGEST, package: bad, status: "OPEN" }]))).listOpenDecisions()).rejects.toThrow(
      /bad decision/,
    );
  });
});

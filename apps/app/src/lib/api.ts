import { isHex, type Hex } from "viem";
import { decisionJson, parseDecisionPackage, type DecisionPackage } from "./escrowDecisions";
import {
  parseApprovalPackage,
  parseProposalPackage,
  toJson,
  type ApprovalPackage,
  type ProposalPackage,
} from "./proposal";

/**
 * Client for the signature store (`pl-backend`, B1; D67, D68). The service is **untrusted** (05c §3): every package it
 * returns goes through the same parsers and the same on-chain checks as a pasted one, and the contracts check every
 * signature again at `execute`. It saves passing JSON around, nothing more.
 */

/** TanStack Query key of the open-proposals list; screens invalidate it after a write. */
export const OPEN_PROPOSALS_KEY = ["open-proposals"] as const;
/** TanStack Query key of the open escrow decisions (W9). */
export const OPEN_DECISIONS_KEY = ["open-decisions"] as const;

/** Built into the browser bundle; empty = no service, copy and paste only. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

/** Cloud Run and Neon both scale to zero: the first request after a quiet spell waits for both to wake up. */
const TIMEOUT_MS = 20_000;

/** The API stores a proposal only once it is OPEN on-chain; its RPC can be a block behind ours right after `propose`. */
const SHARE_ATTEMPTS = 4;
const SHARE_RETRY_MS = 4_000;
const NOT_YET_ON_CHAIN = /is NONE on-chain/;

export type StoredProposal = {
  package: ProposalPackage;
  /** The last status the API read from the chain: OPEN, EXECUTED or CANCELLED. */
  status: string;
  approvals: ApprovalPackage[];
  createdAt: string;
};

/** A refusal or failure from the service, with a message a person can act on. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number, // 0 = no answer (network, timeout)
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const STATUS_TEXT: Record<number, string> = {
  400: "The signature service rejected the package",
  403: "The signature service refused this signer",
  404: "The signature service doesn't know this proposal",
  409: "Already saved",
  422: "The signature service refused it",
  429: "Too many requests to the signature service: wait a minute",
  502: "The signature service couldn't read the chain: try again shortly",
};

/** Nest's error body is `{ message: string | string[], statusCode }`; the messages are written for people (B1). */
export function errorMessage(status: number, body: unknown): string {
  const prefix = STATUS_TEXT[status] ?? `The signature service failed (HTTP ${status})`;
  const raw = typeof body === "object" && body !== null ? (body as { message?: unknown }).message : undefined;
  const details = (Array.isArray(raw) ? raw : [raw]).filter((m): m is string => typeof m === "string" && m !== "");
  if (status === 429 || status === 502 || details.length === 0) return prefix;
  return `${prefix}: ${details.join("; ")}`;
}

function parseStored(body: unknown): StoredProposal {
  if (typeof body !== "object" || body === null) throw new ApiError("The signature service sent an unreadable answer", 200);
  const view = body as Record<string, unknown>;
  if (typeof view.status !== "string" || typeof view.createdAt !== "string" || !Array.isArray(view.approvals)) {
    throw new ApiError("The signature service sent an unreadable answer", 200);
  }
  try {
    return {
      package: parseProposalPackage(JSON.stringify(view.package)),
      status: view.status,
      approvals: view.approvals.map((a) => parseApprovalPackage(JSON.stringify(a))),
      createdAt: view.createdAt,
    };
  } catch (e) {
    throw new ApiError(`The signature service sent a bad package: ${e instanceof Error ? e.message : String(e)}`, 200);
  }
}

/** What the API returns for a stored invoice document (B2, D70). `token` is the secret link: whoever has it can read. */
export type StoredDocument = { invoiceId: bigint; docHash: Hex; token: string };

/** The API's own document types (B2): it checks the bytes too, so this is only an early, friendlier refusal. */
export const DOCUMENT_TYPES = ["application/pdf", "image/png", "image/jpeg"] as const;

/** How each type's files start: the API's list (`file-types.ts` in pl-backend). Keep the two the same. */
const FIRST_BYTES: Record<(typeof DOCUMENT_TYPES)[number], readonly number[]> = {
  "application/pdf": [0x25, 0x50, 0x44, 0x46, 0x2d], // "%PDF-"
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/jpeg": [0xff, 0xd8, 0xff],
};

/** The document type the bytes really are; undefined for anything else, whatever the file is called. */
export function documentType(bytes: Uint8Array): (typeof DOCUMENT_TYPES)[number] | undefined {
  return DOCUMENT_TYPES.find((type) => FIRST_BYTES[type].every((byte, i) => bytes[i] === byte));
}

const DOCUMENT_TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** Like proposals: right after `createInvoice` the API's RPC can be a block behind and not see the invoice yet. */
const NOT_CREATED_YET = /does not exist/;

function parseDocument(body: unknown): StoredDocument {
  const view = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  if (typeof view.invoiceId !== "string" || !/^\d+$/.test(view.invoiceId)) throw unreadable();
  if (typeof view.docHash !== "string" || !isHex(view.docHash) || view.docHash.length !== 66) throw unreadable();
  if (typeof view.token !== "string" || !DOCUMENT_TOKEN.test(view.token)) throw unreadable();
  return { invoiceId: BigInt(view.invoiceId), docHash: view.docHash.toLowerCase() as Hex, token: view.token };
}

const DOCUMENT_STATUS_TEXT: Record<number, string> = {
  404: "The service can't see this invoice on-chain",
  413: "The file is over the service's 10 MB limit",
  415: "The service takes PDF, PNG or JPEG files only",
  422: "The service refused the document",
  503: "The service doesn't store documents yet",
};

/** Like `errorMessage`, worded for documents. */
export function documentErrorMessage(status: number, body: unknown): string {
  const prefix = DOCUMENT_STATUS_TEXT[status];
  if (!prefix) return errorMessage(status, body);
  const raw = typeof body === "object" && body !== null ? (body as { message?: unknown }).message : undefined;
  const details = (Array.isArray(raw) ? raw : [raw]).filter((m): m is string => typeof m === "string" && m !== "");
  return details.length === 0 ? prefix : `${prefix}: ${details.join("; ")}`;
}

function unreadable() {
  return new ApiError("The signature service sent an unreadable answer", 200);
}

/** A stored escrow decision (B3): its digest (the Escrow's `decisionDigest`), the package, the API's last status. */
export type StoredDecision = { digest: Hex; package: DecisionPackage; status: string };

function parseDecision(body: unknown): StoredDecision {
  const view = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  if (typeof view.digest !== "string" || !isHex(view.digest) || typeof view.status !== "string") throw unreadable();
  try {
    return { digest: view.digest, package: parseDecisionPackage(view.package), status: view.status };
  } catch (e) {
    throw new ApiError(`The signature service sent a bad decision: ${e instanceof Error ? e.message : String(e)}`, 200);
  }
}

export type Api = ReturnType<typeof createApi>;

export function createApi(baseUrl: string, fetchFn: typeof fetch = fetch) {
  async function request(path: string, init?: { method: "POST"; body: string }): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        ...init,
        headers: init ? { "content-type": "application/json" } : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      const reason = e instanceof Error && e.name === "TimeoutError" ? "no answer in 20 s" : "network error";
      throw new ApiError(`The signature service can't be reached (${reason}): use copy and paste`, 0);
    }
    const body: unknown = await response.json().catch(() => undefined);
    if (!response.ok) throw new ApiError(errorMessage(response.status, body), response.status);
    return body;
  }

  return {
    async listOpen(): Promise<StoredProposal[]> {
      const body = await request("/proposals?status=OPEN");
      if (!Array.isArray(body)) throw new ApiError("The signature service sent an unreadable answer", 200);
      return body.map(parseStored);
    },
    async get(proposalId: Hex): Promise<StoredProposal> {
      return parseStored(await request(`/proposals/${encodeURIComponent(proposalId)}`));
    },
    async postProposal(pkg: ProposalPackage): Promise<StoredProposal> {
      return parseStored(await request("/proposals", { method: "POST", body: toJson(pkg) }));
    },
    async postApproval(proposalId: Hex, pkg: ApprovalPackage): Promise<StoredProposal> {
      const path = `/proposals/${encodeURIComponent(proposalId)}/approvals`;
      return parseStored(await request(path, { method: "POST", body: toJson(pkg) }));
    },
    /** Escrow decisions a maker can submit (B3). Each package is parsed and later re-checked by the maker's browser. */
    async listOpenDecisions(): Promise<StoredDecision[]> {
      const body = await request("/decisions?status=OPEN");
      if (!Array.isArray(body)) throw unreadable();
      return body.map(parseDecision);
    },
    /** Shares a checker's signed decision (B3). */
    async postDecision(pkg: DecisionPackage): Promise<StoredDecision> {
      return parseDecision(await request("/decisions", { method: "POST", body: JSON.stringify(decisionJson(pkg)) }));
    },
    /** Stores an invoice's document (B2): the raw bytes; the API keeps it only if it matches the on-chain hash. */
    async uploadDocument(invoiceId: bigint, bytes: Uint8Array, contentType: string): Promise<StoredDocument> {
      let response: Response;
      try {
        response = await fetchFn(`${baseUrl}/invoices/${invoiceId}/document`, {
          method: "POST",
          headers: { "content-type": contentType },
          body: new Blob([bytes as BlobPart], { type: contentType }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (e) {
        const reason = e instanceof Error && e.name === "TimeoutError" ? "no answer in 20 s" : "network error";
        throw new ApiError(`The signature service can't be reached (${reason})`, 0);
      }
      const body: unknown = await response.json().catch(() => undefined);
      if (!response.ok) throw new ApiError(documentErrorMessage(response.status, body), response.status);
      return parseDocument(body);
    },
  };
}

/** `null` when NEXT_PUBLIC_API_URL is empty: the screens fall back to copy and paste. */
export const api: Api | null = API_URL ? createApi(API_URL) : null;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Uploads a new invoice's document and checks the answer: the API must report the same hash the browser computed.
 * Retries while the API's RPC doesn't see the invoice yet (it was created a moment ago).
 */
export async function uploadInvoiceDocument(
  client: Api,
  invoiceId: bigint,
  bytes: Uint8Array,
  contentType: string,
  expectedHash: Hex,
  wait: (ms: number) => Promise<unknown> = sleep,
): Promise<StoredDocument> {
  for (let attempt = 1; ; attempt++) {
    try {
      const stored = await client.uploadDocument(invoiceId, bytes, contentType);
      if (stored.invoiceId !== invoiceId || stored.docHash !== expectedHash.toLowerCase()) {
        throw new ApiError("The signature service stored a different document than this one", 200);
      }
      return stored;
    } catch (e) {
      const notYet = e instanceof ApiError && e.status === 404 && NOT_CREATED_YET.test(e.message);
      if (!notYet || attempt >= SHARE_ATTEMPTS) throw e;
      await wait(SHARE_RETRY_MS);
    }
  }
}

/**
 * Share a proposal right after `propose`. Retries while the API's RPC hasn't seen the block yet, and treats
 * "already saved" (409) as done: a second click or a second tab must not look like a failure.
 */
export async function shareProposal(client: Api, pkg: ProposalPackage, wait: (ms: number) => Promise<unknown> = sleep): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await client.postProposal(pkg);
      return;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) return;
      const lagging = e instanceof ApiError && e.status === 422 && NOT_YET_ON_CHAIN.test(e.message);
      if (!lagging || attempt >= SHARE_ATTEMPTS) throw e;
      await wait(SHARE_RETRY_MS);
    }
  }
}

/** Approvals as the Execute panel's text box expects them: packages separated by a blank line. */
export function approvalsText(stored: StoredProposal): string {
  return stored.approvals.map((a) => toJson(a)).join("\n\n");
}

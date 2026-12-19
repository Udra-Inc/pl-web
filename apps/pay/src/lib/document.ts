import { keccak256, type Hex } from "viem";

/**
 * The invoice's document, fetched from the API with the secret token from the pay link (B2, D70) and checked in the
 * payer's browser against the hash the issuer put on-chain. The API is untrusted (05c §3): a file that doesn't match
 * is never offered, whatever the API says.
 */

/** Built into the browser bundle; empty = this deploy shows no documents. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

const TIMEOUT_MS = 20_000; // Cloud Run and Neon wake up from zero
const TYPES: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" };

export type VerifiedDocument = { ok: true; bytes: Uint8Array; contentType: string; filename: string };
export type DocumentResult = VerifiedDocument | { ok: false; reason: string };

export async function fetchVerifiedDocument(
  baseUrl: string,
  invoiceId: bigint,
  token: string,
  expectedHash: Hex,
  fetchFn: typeof fetch = fetch,
): Promise<DocumentResult> {
  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/documents/${encodeURIComponent(token)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      referrerPolicy: "no-referrer",
    });
  } catch {
    return { ok: false, reason: "The document service can't be reached right now. Try again in a minute." };
  }
  if (response.status === 404) return { ok: false, reason: "This document link isn't valid. Ask the sender for a new one." };
  if (!response.ok) return { ok: false, reason: `The document service failed (HTTP ${response.status}).` };

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (keccak256(bytes) !== expectedHash.toLowerCase()) {
    return { ok: false, reason: "The file doesn't match the document this invoice was created with. Don't rely on it." };
  }
  const contentType = (response.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  const extension = TYPES[contentType];
  if (!extension) return { ok: false, reason: "The document has an unexpected file type." };
  return { ok: true, bytes, contentType, filename: `invoice-${invoiceId}.${extension}` };
}

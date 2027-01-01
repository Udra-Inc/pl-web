/**
 * What went wrong in one line, without any URL (an RPC URL can carry its API key). viem's full message also lists the
 * request it sent, thousands of characters long. "…for the following reason:" keeps the line after it: that is the reason.
 */
export function shortReason(e: unknown): string {
  const raw =
    e && typeof e === "object" && "shortMessage" in e && typeof e.shortMessage === "string"
      ? e.shortMessage
      : e instanceof Error
        ? e.message
        : String(e);
  const [first = "", ...rest] = raw.split("\n").map((line) => line.trim());
  const reason = first.endsWith(":") ? `${first} ${rest.find((line) => line !== "") ?? ""}` : first;
  return reason.replace(/https?:\/\/\S+/g, "[rpc]").trim() || "unknown error";
}

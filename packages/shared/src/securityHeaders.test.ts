import { describe, expect, it } from "vitest";
import { SECURITY_HEADERS } from "./securityHeaders";

const header = (key: string) => SECURITY_HEADERS.find((h) => h.key === key)?.value;

describe("security headers (W5, D66)", () => {
  it("forbid framing, the modern and the old way", () => {
    expect(header("Content-Security-Policy")).toBe("frame-ancestors 'none'");
    expect(header("X-Frame-Options")).toBe("DENY");
  });

  it("turn off MIME sniffing and full-URL referrers", () => {
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  });
});

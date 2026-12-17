import { describe, expect, it } from "vitest";
import { SECURITY_HEADERS } from "@tpl/shared/securityHeaders";
import nextConfig from "../next.config";

// W5 + W6: each app applies the shared headers itself (the values are tested in @tpl/shared).
describe("next.config", () => {
  it("applies the security headers to every path, and the X-Powered-By header is off", async () => {
    const rules = await nextConfig.headers?.();
    expect(rules).toEqual([{ source: "/:path*", headers: [...SECURITY_HEADERS] }]);
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});

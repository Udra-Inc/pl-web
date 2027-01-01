import type { NextConfig } from "next";
// Relative path, not the package name: Next loads this file before it compiles workspace packages.
import { SECURITY_HEADERS } from "../../packages/shared/src/securityHeaders";

/** The pay app (D66): same security headers as the internal app; nothing else shared but `@tpl/shared`. */
const nextConfig: NextConfig = {
  transpilePackages: ["@tpl/shared", "@tpl/ui"],
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: [...SECURITY_HEADERS] }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

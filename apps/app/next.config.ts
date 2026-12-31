import type { NextConfig } from "next";
// Relative path, not the package name: Next loads this file before it compiles workspace packages.
import { SECURITY_HEADERS } from "../../packages/shared/src/securityHeaders";

const nextConfig: NextConfig = {
  transpilePackages: ["@tpl/shared", "@tpl/ui"], // shared code is TypeScript source (W6, D66)
  cacheComponents: true,
  poweredByHeader: false, // don't advertise the framework version
  async headers() {
    return [{ source: "/:path*", headers: [...SECURITY_HEADERS] }];
  },
  partialPrefetching: true,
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

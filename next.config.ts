import type { NextConfig } from "next";
import { readPublicEnv } from "./src/lib/env";
import { securityHeaders } from "./src/lib/security-headers";

// Throws, and so stops the build, if the key variable holds anything but a
// publishable key, or the URL is malformed. Without the variables the app builds
// and shows a notice.
const supabaseUrl = readPublicEnv(process.env)?.url ?? null;

const nextConfig: NextConfig = {
  // No reason to announce what the server runs.
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    const headers = securityHeaders(supabaseUrl, process.env.NODE_ENV === "development");
    return [{ source: "/:path*", headers }];
  },
};

export default nextConfig;

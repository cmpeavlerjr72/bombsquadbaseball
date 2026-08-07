import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the Cloudflare quick-tunnel domain to reach the dev server without
  // Next.js blocking it as a cross-origin request. Safe to remove if you stop
  // tunneling. See: https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins
  allowedDevOrigins: ["*.trycloudflare.com"],
};

export default nextConfig;

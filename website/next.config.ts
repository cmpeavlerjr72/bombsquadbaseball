import type { NextConfig } from "next";

/**
 * BUILD-TIME ENVIRONMENT CHECK
 *
 * `NEXT_PUBLIC_*` values are compiled into the bundle when the app is built,
 * not read when it runs. So a deploy that builds without them produces a green
 * build and a site that 500s on every request — and adding the variables
 * afterwards and restarting does nothing, because the build already baked in
 * `undefined`.
 *
 * That failure mode is confusing enough to be worth shouting about in the build
 * log. This warns rather than throws so a fresh clone or a CI job can still run
 * `npm run build` without credentials.
 */
const BUILD_TIME_REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
];

const missing = BUILD_TIME_REQUIRED.filter((name) => !process.env[name]);

if (missing.length > 0 && process.env.npm_lifecycle_event === "build") {
  const line = "=".repeat(72);
  console.warn(
    `\n${line}\n` +
      `  WARNING: building without ${missing.join(", ")}\n` +
      `${line}\n` +
      `  These are compiled in at BUILD time. This build will succeed and then\n` +
      `  fail at runtime with "Your project's URL and Key are required".\n\n` +
      `  Set them in your host's environment, then trigger a NEW BUILD —\n` +
      `  restarting the service will not pick them up.\n` +
      `${line}\n`,
  );
}

const nextConfig: NextConfig = {
  // Allow the Cloudflare quick-tunnel domain to reach the dev server without
  // Next.js blocking it as a cross-origin request. Safe to remove if you stop
  // tunneling. See: https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins
  allowedDevOrigins: ["*.trycloudflare.com"],

  experimental: {
    serverActions: {
      // Server actions default to a 1 MB request body, which a phone photo
      // blows past immediately. 8 MB covers the 5 MB sponsor-logo cap plus
      // multipart overhead and leaves room for document uploads; the real
      // per-file limits are enforced in the actions and by each storage
      // bucket's file_size_limit.
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;

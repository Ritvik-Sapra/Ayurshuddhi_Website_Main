import type { NextConfig } from "next";

/**
 * Anti-framing and sniffing headers for every response. The CSP is frame-ancestors only on
 * purpose: a fuller policy would block the Cloudflare Turnstile script/iframe on /book and /contact.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

/** Static files in public/ that are only ever replaced under a new name. */
const immutableCache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];

const nextConfig: NextConfig = {
  // Dev only: lets an ngrok tunnel (free domains change per tunnel) load /_next/hmr and other dev resources.
  allowedDevOrigins: ["*.ngrok-free.dev"],
  transpilePackages: ["@ayurshuddhi/db", "@ayurshuddhi/shared"],
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      { source: "/media/:path*", headers: immutableCache },
      { source: "/brand/:path*", headers: immutableCache },
    ];
  },
  images: {
    qualities: [60, 75],
    // The optimizer's output is keyed by source URL + width + quality; a year matches the headers above.
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname:
          "/images/cncydv6r/development/0669a9a9b9faed6f52a4f5673aeb9380a497d03e-1800x1200.jpg",
        search: "",
      },
    ],
  },
};

export default nextConfig;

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

const nextConfig: NextConfig = {
  transpilePackages: ["@ayurshuddhi/db", "@ayurshuddhi/shared"],
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  images: {
    qualities: [75, 90],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev",
        pathname: "/images/**",
      },
    ],
  },
};

export default nextConfig;

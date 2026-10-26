import type { NextConfig } from "next";

/** Sent with every response: private panel, never framed, no referrer leaks, no content sniffing. */
const securityHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
];

const nextConfig: NextConfig = {
  transpilePackages: ["@ayurshuddhi/db", "@ayurshuddhi/shared"],
  // Lets requireAdmin() call forbidden() so a non-admin gets a real 403 page.
  experimental: { authInterrupts: true },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Patient data must never be cached, by the browser or a proxy: every page, route handler
        // and Server Action response. Everything under /_next/ (hashed chunks, fonts, the image
        // optimiser) and the public image and font files keep Next's own long-lived caching.
        source:
          "/((?!_next/|.*\\.(?:svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf)$).*)",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;

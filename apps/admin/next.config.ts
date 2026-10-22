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
        // Patient data must never be cached, by the browser or a proxy. Every page and route
        // handler; only the build's hashed static files and the image optimiser are left out.
        source: "/((?!_next/static|_next/image).*)",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;

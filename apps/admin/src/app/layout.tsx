import type { Metadata, Viewport } from "next";
import { devBypassActive } from "@/backend/auth/devBypass";
import { DevBanner } from "@/frontend/components/layout/DevBanner";
import { site } from "@/frontend/content/site";
import { fontClassNames } from "@/frontend/lib/fonts";
import "@/frontend/styles/globals.css";
import "@/frontend/styles/motion.css";
import "@/frontend/styles/print.css";

export const metadata: Metadata = {
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.description,
  // Not for search engines: also sent as an X-Robots-Tag header and disallowed in robots.txt.
  robots: { index: false, follow: false, nocache: true },
};

// "cover" lets the bottom navigation pad itself for the phone's home-indicator area.
export const viewport: Viewport = { viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontClassNames}>
      <body>
        {(await devBypassActive()) ? <DevBanner /> : null}
        <a href="#main" className="skip-link">
          {site.skipLink}
        </a>
        {children}
      </body>
    </html>
  );
}

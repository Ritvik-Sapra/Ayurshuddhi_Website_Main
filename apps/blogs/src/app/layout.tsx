import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/frontend/components/layout/SiteFooter";
import { SiteHeader } from "@/frontend/components/layout/SiteHeader";
import { navCopy } from "@/frontend/content/blog";
import { site } from "@/frontend/content/site";
import { newsreader, openSans } from "@/frontend/lib/fonts";
import "@/frontend/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: "/", types: { "application/rss+xml": "/rss.xml" } },
  openGraph: { type: "website", siteName: site.name, locale: site.locale },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#456a4b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${openSans.variable} ${newsreader.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          {navCopy.skipLink}
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

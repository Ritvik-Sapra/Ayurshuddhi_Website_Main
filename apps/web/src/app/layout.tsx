import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { signOutAction } from "@/backend/actions/auth";
import { openSans } from "@/frontend/lib/fonts";
import { site } from "@/frontend/content/site";
import { jsonLdString, localBusinessJsonLd } from "@/frontend/lib/jsonld";
import { NavBar } from "@/frontend/components/layout/NavBar";
import { MemberProvider } from "@/frontend/components/layout/MemberProvider";
import { NavigationTracker } from "@/frontend/components/layout/NavigationTracker";
import { SmoothScroll } from "@/frontend/components/layout/SmoothScroll";
import { MotionProvider } from "@/frontend/components/ui/MotionProvider";
import "@/frontend/styles/globals.css";
import "@/frontend/styles/motion.css";
import "@/frontend/styles/skeleton.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name}: Ayurveda & Naturopathy in Greater Noida`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: "en_IN",
    title: `${site.name}: Ayurveda & Naturopathy in Greater Noida`,
    description: site.description,
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: "#456a4b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={openSans.variable} data-scroll-behavior="smooth">
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <NavigationTracker />
        <SmoothScroll />
        <MemberProvider>
          <NavBar signOutAction={signOutAction} />
          <MotionProvider>{children}</MotionProvider>
        </MemberProvider>
        <Analytics />
        <script
          type="application/ld+json"
          // Static, server-generated data: safe to inline.
          dangerouslySetInnerHTML={{ __html: jsonLdString(localBusinessJsonLd()) }}
        />
      </body>
    </html>
  );
}

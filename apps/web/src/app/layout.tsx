import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { signOutAction } from "@/backend/actions/auth";
import { env } from "@/backend/env";
import { newsreader, openSans } from "@/frontend/lib/fonts";
import { site } from "@/frontend/content/site";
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
  // Defaults only. Pages set their own title, description, canonical and share tags
  // (frontend/lib/metadata.ts); a canonical here would point every other page at the home page.
  openGraph: { type: "website", siteName: site.name, locale: "en_IN" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#456a4b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${openSans.variable} ${newsreader.variable}`}
      data-scroll-behavior="smooth"
    >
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
        {/* Their scripts are served by Vercel only; elsewhere the requests return non-JS. */}
        {env.ON_VERCEL && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}

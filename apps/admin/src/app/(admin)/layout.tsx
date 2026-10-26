import Link from "next/link";
import { signOutAction } from "@/backend/actions/auth";
import { GuardUnavailableError, requireAdmin } from "@/backend/auth/requireAdmin";
import { isMfaRequired } from "@/backend/env";
import { MfaOffBanner } from "@/frontend/components/layout/MfaOffBanner";
import { AppHeader } from "@/frontend/components/layout/AppHeader";
import { BottomNav } from "@/frontend/components/layout/BottomNav";
import { CenteredCard } from "@/frontend/components/layout/CenteredCard";
import { TabNav } from "@/frontend/components/layout/TabNav";
import { unavailablePage } from "@/frontend/content/site";
import { buttonClass } from "@/frontend/lib/ui";

// A page may not run longer than this: a hang fails in 30 s, not in the platform's 300.
export const maxDuration = 30;

/**
 * The shell around every admin page: header, tabs, content column. Each page also calls
 * requireAdmin() itself; this call only keeps the header honest. If the guard cannot reach the
 * database or the sign-in service within its time limit, the admin gets a clear page instead of an
 * open request.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (error) {
    // Redirects, 403 and 404 are errors too: only the guard's own "unavailable" is handled here.
    if (!(error instanceof GuardUnavailableError)) throw error;
    return (
      <CenteredCard title={unavailablePage.title}>
        <p role="alert">{unavailablePage.body}</p>
        <Link href="/" className={`${buttonClass.primary} w-full`}>
          {unavailablePage.retry}
        </Link>
      </CenteredCard>
    );
  }
  return (
    <>
      {isMfaRequired() ? null : <MfaOffBanner />}
      <AppHeader email={admin.email} signOutAction={signOutAction} />
      <TabNav />
      <BottomNav />
      <main
        id="main"
        className="fade-in mx-auto flex w-full max-w-page flex-col gap-8 px-4 pb-24 pt-8 sm:px-6 sm:pb-14 sm:pt-14"
      >
        {children}
      </main>
    </>
  );
}

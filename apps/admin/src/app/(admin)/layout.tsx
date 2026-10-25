import { signOutAction } from "@/backend/actions/auth";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import { isMfaRequired } from "@/backend/env";
import { MfaOffBanner } from "@/frontend/components/layout/MfaOffBanner";
import { AppHeader } from "@/frontend/components/layout/AppHeader";
import { BottomNav } from "@/frontend/components/layout/BottomNav";
import { TabNav } from "@/frontend/components/layout/TabNav";

/**
 * The shell around every admin page: header, tabs, content column. Each page also calls
 * requireAdmin() itself; this call only keeps the header honest.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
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

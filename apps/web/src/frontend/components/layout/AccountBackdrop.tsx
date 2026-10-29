import type { ReactNode } from "react";
import { BackButton } from "@/frontend/components/ui/BackButton";
import { MenuBotanicals } from "@/frontend/components/ui/MenuBotanicals";

/**
 * The account-page theme: dark green from under the nav down, the menu's line-art botanicals
 * behind the content, and a Back button top-left. Children render below the Back button.
 */
export function AccountBackdrop({ children }: { children: ReactNode }) {
  return (
    <section className="relative isolate flex min-h-svh flex-col bg-green-dark pt-(--nav-height)">
      <MenuBotanicals />
      {/* Lined up with the logo chip above it. */}
      <div className="relative px-6 pt-4 lg:pt-6">
        <BackButton />
      </div>
      {children}
    </section>
  );
}

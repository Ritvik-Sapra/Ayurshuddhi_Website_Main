import Image from "next/image";
import Link from "next/link";
import { site } from "@/frontend/content/site";
import { buttonClass } from "@/frontend/lib/ui";

type AppHeaderProps = {
  email: string;
  signOutAction: () => Promise<void>;
};

/** Mark, name and the avatar menu. The menu is the native popover, so it needs no script. */
export function AppHeader({ email, signOutAction }: AppHeaderProps) {
  const initial = (email[0] ?? "?").toUpperCase();
  return (
    <header className="border-b border-border bg-canvas print:hidden">
      <div className="mx-auto flex min-h-16 w-full max-w-page items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <Image
            src={site.mark.src}
            alt=""
            width={site.mark.size}
            height={site.mark.size}
            priority
          />
          {site.name}
        </Link>
        <button
          type="button"
          popoverTarget="user-menu"
          aria-label={`${site.userMenu.button}: ${email}`}
          className="flex size-11 items-center justify-center rounded-full border border-border bg-surface font-semibold"
        >
          {initial}
        </button>
        <div
          id="user-menu"
          popover="auto"
          className="user-menu w-72 rounded-card border border-border bg-canvas p-4 text-ink shadow-menu"
        >
          <p className="text-sm text-ink-muted">{site.userMenu.signedInAs}</p>
          <p className="mb-4 break-all font-semibold">{email}</p>
          <form action={signOutAction}>
            <button type="submit" className={`${buttonClass.secondary} w-full`}>
              {site.userMenu.signOut}
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

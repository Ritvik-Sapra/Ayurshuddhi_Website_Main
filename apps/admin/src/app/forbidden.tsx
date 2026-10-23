import { signOutAction } from "@/backend/actions/auth";
import { CenteredCard } from "@/frontend/components/layout/CenteredCard";
import { forbiddenPage } from "@/frontend/content/login";
import { buttonClass } from "@/frontend/lib/ui";

/** The 403 page requireAdmin() shows to anyone signed in who is not an admin. */
export default function Forbidden() {
  return (
    <CenteredCard title={forbiddenPage.title}>
      <p>{forbiddenPage.body}</p>
      <form action={signOutAction}>
        <button type="submit" className={`${buttonClass.primary} w-full`}>
          {forbiddenPage.signOut}
        </button>
      </form>
    </CenteredCard>
  );
}

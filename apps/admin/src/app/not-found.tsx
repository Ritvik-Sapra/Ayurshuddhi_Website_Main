import Link from "next/link";
import { CenteredCard } from "@/frontend/components/layout/CenteredCard";
import { notFoundPage } from "@/frontend/content/site";
import { buttonClass } from "@/frontend/lib/ui";

export default function NotFound() {
  return (
    <CenteredCard title={notFoundPage.title}>
      <p>{notFoundPage.body}</p>
      <Link href="/" className={`${buttonClass.primary} w-full`}>
        {notFoundPage.home}
      </Link>
    </CenteredCard>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import { getRequest } from "@/backend/queries/requests";
import { RequestDetail } from "@/frontend/components/sections/requests/RequestDetail";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { requestDetail, requestsPage } from "@/frontend/content/requests";

export const metadata: Metadata = { title: requestsPage.title };

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const request = await getRequest(id.data);
  if (!request) notFound();

  return (
    <>
      <Link href="/requests" className="inline-flex min-h-11 items-center underline">
        {requestDetail.back}
      </Link>
      <PageHeader
        title={request.name}
        intro={`${requestDetail.referenceLabel} ${request.reference}`}
      />
      <RequestDetail request={request} now={new Date()} />
    </>
  );
}

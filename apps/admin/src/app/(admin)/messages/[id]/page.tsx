import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import { getMessage } from "@/backend/queries/messages";
import { MessageDetail } from "@/frontend/components/sections/messages/MessageDetail";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { messageDetail, messagesPage } from "@/frontend/content/messages";

export const metadata: Metadata = { title: messagesPage.title };

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const message = await getMessage(id.data);
  if (!message) notFound();

  return (
    <>
      <Link href="/messages" className="inline-flex min-h-11 items-center underline">
        {messageDetail.back}
      </Link>
      <PageHeader title={message.subject ?? messagesPage.noSubject} intro={message.name} />
      <MessageDetail message={message} now={new Date()} />
    </>
  );
}

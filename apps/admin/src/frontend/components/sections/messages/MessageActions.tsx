"use client";

import { useActionState } from "react";
import { messageDetail } from "@/frontend/content/messages";
import { buttonClass } from "@/frontend/lib/ui";
import type { AdminActionResult } from "@ayurshuddhi/shared/schemas/adminBooking";

type Props = {
  messageId: string;
  handled: boolean;
  /** Server Action (markMessageHandledAction). */
  action: (previous: AdminActionResult | null, formData: FormData) => Promise<AdminActionResult>;
};

/** "Mark as handled" for one contact message; once handled it only says so. */
export function MessageActions({ messageId, handled, action }: Props) {
  const [result, formAction, pending] = useActionState(action, null);
  if (handled) return <p className="font-semibold">{messageDetail.handled}</p>;
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="messageId" value={messageId} />
      <button
        type="submit"
        disabled={pending}
        className={`${buttonClass.secondary} w-full sm:w-auto`}
      >
        {messageDetail.markHandled}
      </button>
      <p role="status" className="text-sm">
        {pending ? messageDetail.saving : (result?.message ?? "")}
      </p>
    </form>
  );
}

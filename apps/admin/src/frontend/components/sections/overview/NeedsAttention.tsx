import Link from "next/link";
import type { ReactNode } from "react";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { common } from "@/frontend/content/common";
import { overview } from "@/frontend/content/overview";
import { formatTime, relativeTime } from "@/frontend/lib/format";

type NeedsAttentionProps = {
  now: Date;
  /** All of today's visits in time order; the panel shows the first 5. */
  visits: { id: string; startsAt: string; patientName: string | null; serviceName: string }[];
  messages: {
    rows: { id: string; name: string; subject: string | null; createdAt: string }[];
    total: number;
  };
};

const LIMIT = 5;
const itemClass = "block rounded-card py-2 hover:underline";
const seeAllClass = "mt-2 inline-flex min-h-11 items-center font-semibold underline";

function Column({
  id,
  title,
  empty,
  seeAll,
  children,
}: {
  id: string;
  title: string;
  /** Shown instead of the list when there is nothing yet. */
  empty: string | null;
  seeAll: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="font-semibold">
        {title}
      </h3>
      {empty ? <p className="mt-2">{empty}</p> : <ul className="mt-2">{children}</ul>}
      {seeAll}
    </section>
  );
}

/** Vanilla panel at the top of the Overview: what the clinic should look at first. */
export function NeedsAttention({ now, visits, messages }: NeedsAttentionProps) {
  const { attention } = overview;
  return (
    <InfoPanel title={attention.title} className="p-4 sm:p-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Column
          id="attention-visits"
          title={attention.visits.title}
          empty={visits.length === 0 ? attention.visits.empty : null}
          seeAll={
            visits.length > 0 ? (
              <Link href="/bookings?when=today" className={seeAllClass}>
                {attention.visits.seeAll(visits.length)}
              </Link>
            ) : null
          }
        >
          {visits.slice(0, LIMIT).map((visit) => (
            <li key={visit.id}>
              <Link href={`/bookings/${visit.id}`} className={itemClass}>
                <span className="block font-semibold">
                  {formatTime(visit.startsAt)} · {visit.patientName ?? common.unnamed}
                </span>
                <span className="block text-sm">{visit.serviceName}</span>
              </Link>
            </li>
          ))}
        </Column>
        <Column
          id="attention-messages"
          title={attention.messages.title}
          empty={messages.rows.length === 0 ? attention.messages.empty : null}
          seeAll={
            messages.total > 0 ? (
              <Link href="/messages" className={seeAllClass}>
                {attention.messages.seeAll(messages.total)}
              </Link>
            ) : null
          }
        >
          {messages.rows.map((message) => (
            <li key={message.id}>
              <Link href={`/messages/${message.id}`} className={itemClass}>
                <span className="block font-semibold">{message.name}</span>
                <span className="block text-sm">
                  {message.subject ? `${message.subject} · ` : ""}
                  {relativeTime(message.createdAt, now)}
                </span>
              </Link>
            </li>
          ))}
        </Column>
      </div>
    </InfoPanel>
  );
}

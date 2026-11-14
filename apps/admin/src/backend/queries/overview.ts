import "server-only";
import { and, asc, count, desc, eq, gt, gte, lt, lte, ne, sql } from "drizzle-orm";
import { bookings, contactMessages, profiles, services } from "@ayurshuddhi/db/schema";
import { db } from "@/backend/db/client";
import {
  countsAsVisit,
  daysFromToday,
  isoUtc,
  patientName,
  patientPhone,
  todayStart,
  zoneSql,
} from "@/backend/queries/sql";

/**
 * One query per Overview card. "This week" is the last 7 days including today, "last week" the 7
 * before that, and "the next 7 days" runs from now. Every day boundary is computed in the
 * database in Asia/Kolkata (see sql.ts).
 *
 * Everything comes from `bookings`. Visits skip cancelled and unpaid online bookings (see
 * `countsAsVisit`); "received" bookings only skip the unpaid online ones.
 */

/** A booking that was received: any status except an online booking still waiting for payment. */
const received = ne(bookings.status, "pending_payment");

const now = sql`now()`;
const inSevenDays = sql`now() + interval '7 days'`;

/** Visits whose start falls in today's clinic day, in time order. Also feeds the day sheet. */
export async function getTodaysVisits() {
  return db
    .select({
      id: bookings.id,
      startsAt: isoUtc(bookings.startsAt),
      patientName,
      patientPhone,
      serviceName: services.name,
    })
    .from(bookings)
    .innerJoin(services, eq(bookings.serviceId, services.id))
    .leftJoin(profiles, eq(bookings.patientId, profiles.id))
    .where(
      and(
        countsAsVisit,
        gte(bookings.startsAt, todayStart),
        lt(bookings.startsAt, daysFromToday(1)),
      ),
    )
    .orderBy(asc(bookings.startsAt));
}

/** Visits in the next 7 days: how many, and the very next one. */
export async function getUpcoming() {
  const [next] = await db
    .select({
      total: sql<number>`count(*) over ()`.mapWith(Number),
      startsAt: isoUtc(bookings.startsAt),
      patientName,
    })
    .from(bookings)
    .leftJoin(profiles, eq(bookings.patientId, profiles.id))
    .where(and(countsAsVisit, gt(bookings.startsAt, now), lte(bookings.startsAt, inSevenDays)))
    .orderBy(asc(bookings.startsAt))
    .limit(1);
  return next ?? { total: 0, startsAt: null, patientName: null };
}

/** Bookings received (by the day they were made) this week and last week; unpaid online ones left out. */
export async function getBookingsWeekly() {
  const [row] = await db
    .select({
      thisWeek:
        sql<number>`count(*) filter (where ${bookings.createdAt} >= ${daysFromToday(-6)})`.mapWith(
          Number,
        ),
      lastWeek:
        sql<number>`count(*) filter (where ${bookings.createdAt} < ${daysFromToday(-6)})`.mapWith(
          Number,
        ),
    })
    .from(bookings)
    .where(and(received, gte(bookings.createdAt, daysFromToday(-13))));
  return row ?? { thisWeek: 0, lastWeek: 0 };
}

/** Money to collect at the clinic for visits in the next 7 days, in paise. */
export async function getCashExpected() {
  const [row] = await db
    .select({
      paise: sql<number>`coalesce(sum(${bookings.pricePaise}), 0)`.mapWith(Number),
      visits: count(),
    })
    .from(bookings)
    .where(
      and(
        countsAsVisit,
        eq(bookings.paymentMode, "pay_at_clinic"),
        gt(bookings.startsAt, now),
        lte(bookings.startsAt, inSevenDays),
      ),
    );
  return row ?? { paise: 0, visits: 0 };
}

/** Bookings received on each of the last 14 clinic days, oldest first, zero days included. */
export async function getBookingsPerDay() {
  const rows = await db.execute<{ day: string; total: number }>(sql`
    select to_char(d.day, 'YYYY-MM-DD') as day, count(b.id)::int as total
    from generate_series(
      (now() at time zone ${zoneSql})::date - 13,
      (now() at time zone ${zoneSql})::date,
      interval '1 day'
    ) as d(day)
    left join ${bookings} b
      on (b.created_at at time zone ${zoneSql})::date = d.day::date and b.status <> 'pending_payment'
      and b.created_at >= ${daysFromToday(-13)}
      and b.created_at < ${daysFromToday(1)}
    group by d.day
    order by d.day
  `);
  return Array.from(rows, (row) => ({ day: row.day, total: Number(row.total) }));
}

/** Messages from the last 3 clinic days (today and the 2 before), newest first, 5 at most. */
export async function getRecentMessages() {
  const rows = await db
    .select({
      id: contactMessages.id,
      name: contactMessages.name,
      subject: contactMessages.subject,
      createdAt: isoUtc(contactMessages.createdAt),
      total: sql<number>`count(*) over ()`.mapWith(Number),
    })
    .from(contactMessages)
    .where(gte(contactMessages.createdAt, daysFromToday(-2)))
    .orderBy(desc(contactMessages.createdAt))
    .limit(5);
  return { rows, total: rows[0]?.total ?? 0 };
}

import "server-only";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { consentLogs, profiles } from "@ayurshuddhi/db/schema";
import {
  PRIVACY_VERSION,
  TERMS_VERSION,
  type ConsentAction,
  type ConsentSource,
} from "@ayurshuddhi/shared/constants";

// Every function here takes a user id that MUST come from a verified `auth.getUser()` result (or,
// for a brand-new email sign-up, from the server-side `auth.signUp()` response). `db` bypasses
// RLS, so these ids are the only thing scoping the queries. Never pass an id from a request.

export type ConsentRecord = {
  action: ConsentAction;
  termsVersion: string;
  privacyVersion: string;
  source: ConsentSource;
  createdAt: string;
};

const recordColumns = {
  action: consentLogs.action,
  termsVersion: consentLogs.termsVersion,
  privacyVersion: consentLogs.privacyVersion,
  source: consentLogs.source,
  createdAt: consentLogs.createdAt,
};

/**
 * Appends a consent change with the current Terms and Privacy versions, and mirrors it on
 * profiles.terms_accepted_at (set on grant, cleared on withdrawal). The log is the source of
 * truth; the profile column is a convenience copy.
 */
export async function recordConsent(
  userId: string,
  action: ConsentAction,
  source: ConsentSource,
): Promise<void> {
  await db.transaction(async (tx) => {
    // consent_logs.user_id references profiles, and a profiles row can be missing (deleted by
    // hand in the dashboard): make sure it exists first.
    await tx.insert(profiles).values({ id: userId }).onConflictDoNothing({ target: profiles.id });
    const [active] = await tx
      .update(profiles)
      .set({ termsAcceptedAt: action === "granted" ? sql`now()` : null })
      .where(and(eq(profiles.id, userId), isNull(profiles.deletedAt)))
      .returning({ id: profiles.id });
    if (!active) throw new Error("Inactive profile");
    await tx.insert(consentLogs).values({
      userId,
      action,
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
      source,
    });
  });
}

/** The member's latest consent change, or null if they have never given or withdrawn consent. */
export async function getConsentStatus(userId: string): Promise<ConsentRecord | null> {
  const [latest] = await db
    .select(recordColumns)
    .from(consentLogs)
    .where(eq(consentLogs.userId, userId))
    .orderBy(desc(consentLogs.id))
    .limit(1);
  return latest ?? null;
}

/** Whether a consent record grants the CURRENT Terms and Privacy versions. */
export function isActiveConsent(record: ConsentRecord | null): boolean {
  return (
    record?.action === "granted" &&
    record.termsVersion === TERMS_VERSION &&
    record.privacyVersion === PRIVACY_VERSION
  );
}

/** Latest record is a grant of the current Terms and Privacy versions. */
export async function hasActiveConsent(userId: string): Promise<boolean> {
  return isActiveConsent(await getConsentStatus(userId));
}

/** The member's most recent consent changes, newest first. */
export async function getConsentHistory(userId: string, limit = 10): Promise<ConsentRecord[]> {
  return db
    .select(recordColumns)
    .from(consentLogs)
    .where(eq(consentLogs.userId, userId))
    .orderBy(desc(consentLogs.id))
    .limit(limit);
}

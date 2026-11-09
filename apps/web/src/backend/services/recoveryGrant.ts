import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/backend/db/client";
import { recoveryGrants } from "@ayurshuddhi/db/schema";
import { authCookieOptions } from "@/backend/env";
import { getVerifiedMemberUser } from "@/backend/services/profile";

const name = "password-recovery";
const lifetime = 10 * 60;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function issueRecoveryGrant(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.transaction(async (tx) => {
    await tx.delete(recoveryGrants).where(lte(recoveryGrants.expiresAt, sql`now()`));
    await tx
      .insert(recoveryGrants)
      .values({
        userId,
        tokenHash: hash(token),
        expiresAt: sql`now() + interval '10 minutes'`,
      })
      .onConflictDoUpdate({
        target: recoveryGrants.userId,
        set: { tokenHash: hash(token), expiresAt: sql`now() + interval '10 minutes'` },
      });
  });
  (await cookies()).set(name, token, { ...authCookieOptions, path: "/", maxAge: lifetime });
}

async function recoveryScope() {
  const user = await getVerifiedMemberUser();
  const token = (await cookies()).get(name)?.value;
  if (!user || !token || !/^[\w-]{43}$/.test(token)) return null;
  return and(
    eq(recoveryGrants.userId, user.id),
    eq(recoveryGrants.tokenHash, hash(token)),
    gt(recoveryGrants.expiresAt, sql`now()`),
  );
}

export async function hasRecoveryGrant() {
  const scope = await recoveryScope();
  if (!scope) return false;
  const [grant] = await db
    .select({ userId: recoveryGrants.userId })
    .from(recoveryGrants)
    .where(scope);
  return Boolean(grant);
}

/** Serialize password changes against the grant, keeping it only if Auth rejects the change. */
export async function withRecoveryGrant<T extends { error: unknown }>(change: () => Promise<T>) {
  const scope = await recoveryScope();
  if (!scope) return null;
  const result = await db.transaction(async (tx) => {
    const [grant] = await tx
      .select({ userId: recoveryGrants.userId })
      .from(recoveryGrants)
      .where(scope)
      .for("update");
    if (!grant) return null;
    const result = await change();
    if (!result.error)
      await tx.delete(recoveryGrants).where(eq(recoveryGrants.userId, grant.userId));
    return result;
  });
  if (result && !result.error) (await cookies()).delete(name);
  return result;
}

export async function clearRecoveryGrant() {
  const jar = await cookies();
  const token = jar.get(name)?.value;
  jar.delete(name);
  if (token && /^[\w-]{43}$/.test(token)) {
    await db.delete(recoveryGrants).where(eq(recoveryGrants.tokenHash, hash(token)));
  }
}

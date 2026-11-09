import "server-only";
import { db } from "@/backend/db/client";
import { checkRateLimit as check, type RateLimit } from "@ayurshuddhi/db/rateLimit";
export type { RateLimit, RateLimitResult } from "@ayurshuddhi/db/rateLimit";

export function checkRateLimit(scope: string, subjects: string[], limit?: RateLimit) {
  return check(db, scope, subjects, limit);
}

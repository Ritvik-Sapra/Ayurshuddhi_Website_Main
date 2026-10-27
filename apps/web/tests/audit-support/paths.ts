// Where the audit run keeps its seed file and the servers' logs (git-ignored), and how the audit
// specs read them. See "Security audit specs" in the README.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const OUT = process.env.AUDIT_OUT ?? join(__dirname, ".out");
export const SEED_FILE = join(OUT, "seed.json");
export const LOG_WEB = join(OUT, "log-web.txt");
export const LOG_ADMIN = join(OUT, "log-admin.txt");
export const WEB_DIR = join(__dirname, "../..");
export const ADMIN_DIR = join(__dirname, "../../../admin");

export type SeedUser = { role: string; email: string; id: string; phone: string };
export type SeedTester = {
  users: Record<
    | "unconfirmed"
    | "incomplete"
    | "noconsent"
    | "memberA"
    | "memberB"
    | "admin"
    | "spare1"
    | "spare2",
    SeedUser
  >;
  service: { slug: string; serviceId: string; practitionerId: string; durationMinutes: number };
  bookings: Record<"memberB" | "legacyGuest" | "hostileStrings", { id: string; reference: string }>;
  contactMessageId: string;
  legacyBookingRequest: { id: string; reference: string };
};
type Seed = { testers: Record<"int" | "pen", SeedTester> };

const blankUser = (role: string): SeedUser => ({ role, email: "", id: "", phone: "" });
const blankRow = { id: "", reference: "" };

/**
 * A tester's seeded users and rows. Without the seed file (a plain `npm run test:e2e`) it returns
 * empty values, so the audit specs can still be imported and then skip themselves.
 */
export function loadSeed(tester: "int" | "pen"): SeedTester {
  if (existsSync(SEED_FILE)) {
    return (JSON.parse(readFileSync(SEED_FILE, "utf8")) as Seed).testers[tester];
  }
  const roles = [
    "unconfirmed",
    "incomplete",
    "noconsent",
    "memberA",
    "memberB",
    "admin",
    "spare1",
    "spare2",
  ] as const;
  return {
    users: Object.fromEntries(roles.map((role) => [role, blankUser(role)])) as SeedTester["users"],
    service: { slug: "", serviceId: "", practitionerId: "", durationMinutes: 30 },
    bookings: { memberB: blankRow, legacyGuest: blankRow, hostileStrings: blankRow },
    contactMessageId: "",
    legacyBookingRequest: blankRow,
  };
}

import { seedAudit } from "./seed";

/** Runs once the throwaway Postgres and the servers are up (Playwright starts webServers first). */
export default async function globalSetup() {
  await seedAudit("postgres://postgres:postgres@127.0.0.1:54330/postgres");
}

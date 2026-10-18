import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";

config({ path: "../../apps/web/.env.local" });

export default defineConfig({
    dialect: "postgresql",
    schema: "./src/schema.ts",
    out: "./drizzle",
    dbCredentials: { url: process.env.DATABASE_URL! },
});
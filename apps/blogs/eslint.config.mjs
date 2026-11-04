import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Keeps the frontend / backend / shared split honest (same rules as apps/web). */
const boundary = (groups, message) => ({
  "no-restricted-imports": ["error", { patterns: [{ group: groups, message }] }],
});

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/frontend/**/*.{ts,tsx}"],
    rules: boundary(["@/backend/*", "@/app/*"], "Frontend code must not import backend or app code."),
  },
  {
    files: ["src/backend/**/*.{ts,tsx}"],
    rules: boundary(["@/frontend/*", "@/app/*"], "Backend code must not import frontend or app code."),
  },
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: boundary(
      ["@/frontend/*", "@/backend/*", "@/app/*"],
      "Shared code must stay free of frontend, backend and app imports.",
    ),
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

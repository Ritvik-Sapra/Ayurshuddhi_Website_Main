import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Keeps the frontend / backend split honest (same rules as apps/web, see CLAUDE.md). */
const boundary = (groups, message) => ({
  "no-restricted-imports": ["error", { patterns: [{ group: groups, message }] }],
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/frontend/**/*.{ts,tsx}"],
    rules: boundary(
      ["@/backend/*", "@/app/*", "@ayurshuddhi/db", "@ayurshuddhi/db/*"],
      "Frontend code must not import backend, app or database code. Pass data and actions in as props.",
    ),
  },
  {
    files: ["src/backend/**/*.{ts,tsx}"],
    rules: boundary(
      ["@/frontend/*", "@/app/*"],
      "Backend code must not import frontend or app code.",
    ),
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;

// Fails (exit 1) while the legal copy is still a draft: LEGAL_REVIEWED is false, or any
// [CONFIRM: ...] placeholder is left in src/frontend/content/legal.ts. Run before launch:
//   npm run check:legal
import { readFileSync } from "node:fs";

const file = "src/frontend/content/legal.ts";
const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const problems = [];

const reviewed = source.match(/export const LEGAL_REVIEWED\s*=\s*(true|false)/);
if (!reviewed) problems.push("LEGAL_REVIEWED is missing.");
else if (reviewed[1] !== "true")
  problems.push("LEGAL_REVIEWED is false: the copy has not been legally reviewed.");

const confirms = source
  .split("\n")
  .flatMap((line, index) => (line.includes("[CONFIRM") ? [`  ${file}:${index + 1}`] : []));
if (confirms.length)
  problems.push(`${confirms.length} line(s) still contain [CONFIRM:\n${confirms.join("\n")}`);

if (problems.length) {
  console.error(`Legal copy is not ready:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("Legal copy reviewed and complete.");

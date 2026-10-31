// Fails (exit 1) if the legal copy is not ready: a TODO, CONFIRM or DRAFT marker, a "pending legal
// review" notice or a [PLACEHOLDER: ...] is left in src/frontend/content/legal.ts or in the legal
// page component, or a required passage is missing. Run before launch:
//   npm run check:legal
import { readFileSync } from "node:fs";

const files = [
  "src/frontend/content/legal.ts",
  "src/frontend/components/sections/legal/LegalPage.tsx",
];
const sources = Object.fromEntries(
  files.map((file) => [file, readFileSync(new URL(`../${file}`, import.meta.url), "utf8")]),
);
const legal = sources[files[0]];
const problems = [];

const markers = [
  /\bTODO\b/,
  /\bCONFIRM\b/,
  /\bDRAFT\b/i,
  /pending legal review/i,
  /\[[A-Z][A-Z ]+:/,
];
for (const [file, source] of Object.entries(sources)) {
  source.split("\n").forEach((line, index) => {
    if (markers.some((marker) => marker.test(line)))
      problems.push(`marker at ${file}:${index + 1}`);
  });
}

const required = [
  [
    'section "Google sign-in and Google user data"',
    /title: "\d+\. Google sign-in and Google user data"/,
  ],
  [
    "the Google API Services User Data Policy / Limited Use statement",
    /use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements\./,
  ],
  ['"Last updated" of 2026-11-01', /LAST_UPDATED_ISO = "2026-11-01"/],
];
for (const [name, pattern] of required) {
  if (!pattern.test(legal)) problems.push(`missing: ${name}`);
}

if (problems.length) {
  console.error(`Legal copy is not ready:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("Legal copy complete: no placeholder markers, required passages present.");

import type { PostBody } from "@/shared/post";

export type Heading = { id: string; text: string };

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * The body's h2 headings with unique, URL-safe ids, plus a lookup from block _key to id so the
 * renderer and the table of contents always agree.
 */
export function extractHeadings(body: PostBody): { headings: Heading[]; idByKey: Map<string, string> } {
  const headings: Heading[] = [];
  const idByKey = new Map<string, string>();
  const used = new Set<string>();
  for (const block of body) {
    if (block._type !== "block" || (block as { style?: string }).style !== "h2") continue;
    const children = (block as { children?: { text?: string }[] }).children ?? [];
    const text = children.map((child) => child.text ?? "").join("").trim();
    if (!text) continue;
    const base = slugify(text) || "section";
    let id = base;
    for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
    used.add(id);
    headings.push({ id, text });
    if (block._key) idByKey.set(block._key, id);
  }
  return { headings, idByKey };
}

import { z } from "zod";

/** Control (incl. NUL), format (zero-width, bidi, BOM), line and paragraph separator characters. */
const UNSAFE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
/** The same, except that a new line and a tab are fine in a multi-line field. */
const UNSAFE_MULTILINE = /(?![\n\t])[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
/** Characters that draw nothing on their own: spaces, combining marks, invisible fillers, blank braille. */
const NOT_VISIBLE = /[\s\p{M}\p{Default_Ignorable_Code_Point}⠀]/gu;

export const UNSAFE_TEXT_MESSAGE = "Please remove any unusual or invisible characters";

/**
 * The one rule for free text a visitor types (names, messages, notes): trimmed, normalised to NFC,
 * and free of control and invisible characters. A NUL byte, which Postgres refuses, is a 400 here
 * instead of a 500 later. Pass `multiline` for a textarea (new lines and tabs allowed).
 */
export function safeText({ multiline = false }: { multiline?: boolean } = {}) {
  const unsafe = multiline ? UNSAFE_MULTILINE : UNSAFE;
  return z
    .string()
    .trim()
    .normalize("NFC")
    .refine((value) => !unsafe.test(value), UNSAFE_TEXT_MESSAGE);
}

/** A person's name: safe text with at least 2 visible characters (marks and fillers do not count). */
export function personName(max: number) {
  return safeText()
    .max(max, `Please keep your name under ${max} characters`)
    .refine(
      (value) => [...value.replace(NOT_VISIBLE, "")].length >= 2,
      "Please enter your full name",
    );
}

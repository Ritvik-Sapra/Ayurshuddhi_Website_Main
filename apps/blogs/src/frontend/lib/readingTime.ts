const WORDS_PER_MINUTE = 200;

/** Whole minutes to read `wordCount` words, never below 1. */
export function readingMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
}

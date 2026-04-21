import type { DictionaryEntry } from "./types";
import type { DictionaryIndex } from "./buildDictionaryIndex";
import { lookup } from "./buildDictionaryIndex";

/** Split a phrase into lowercase words for per-word dictionary lookup. */
export function tokenizePhrase(term: string): string[] {
  return term
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-z0-9'-]+|[^a-z0-9'-]+$/gi, ""))
    .filter(Boolean);
}

export interface WordEntries {
  word: string;
  entries: DictionaryEntry[] | undefined;
}

/** Per-word dictionary hits for combining phrases. */
export function collectEntriesForPhrase(
  index: DictionaryIndex,
  phrase: string,
): WordEntries[] {
  const words = tokenizePhrase(phrase);
  return words.map((word) => ({
    word,
    entries: lookup(index, word),
  }));
}

export function shouldSuggestWithOpenRouter(
  term: string,
  exactMatches: DictionaryEntry[] | undefined,
): boolean {
  const tokens = tokenizePhrase(term);
  if (tokens.length >= 2) return true;
  if (!exactMatches?.length) return true;
  return false;
}

import type { DictionaryEntry } from "./types";

export type DictionaryIndex = Map<string, DictionaryEntry[]>;

export function buildIndex(entries: DictionaryEntry[]): DictionaryIndex {
  const map: DictionaryIndex = new Map();
  for (const entry of entries) {
    const key = entry.english_word.trim().toLowerCase();
    if (!key) continue;
    const list = map.get(key);
    if (list) list.push(entry);
    else map.set(key, [entry]);
  }
  return map;
}

export function normalizeLookupTerm(term: string): string {
  return term.trim().toLowerCase();
}

export function lookup(
  index: DictionaryIndex,
  term: string,
): DictionaryEntry[] | undefined {
  const key = normalizeLookupTerm(term);
  if (!key) return undefined;
  return index.get(key);
}

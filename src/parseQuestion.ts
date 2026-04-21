/** Strip trailing sentence punctuation and trim. */
function cleanCaptured(s: string): string {
  return s.replace(/[\s?.!,;:]+$/g, "").trim();
}

const PATTERNS: RegExp[] = [
  /what is\s+(.+?)\s+in yoruba/i,
  /how\s+(?:do you\s+)?say\s+(.+?)\s+in yoruba/i,
  /translate\s+(.+?)\s+to yoruba/i,
];

/**
 * Extract the English word or phrase from a natural-language question.
 * Falls back to the stripped raw input if no pattern matches.
 */
export function parseEnglishTerm(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";

  for (const re of PATTERNS) {
    const m = trimmed.match(re);
    if (m?.[1]) return cleanCaptured(m[1]);
  }

  return cleanCaptured(trimmed.replace(/\?+$/g, ""));
}

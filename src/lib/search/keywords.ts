const STOP_WORDS = new Set([
  "a", "an", "and", "the", "of", "for", "to", "in", "on", "at", "i", "my", "me",
  "that", "this", "those", "these", "what", "were", "was", "is", "are", "saved",
  "save", "show", "find", "with", "from", "about", "did", "want", "wanted",
]);

/**
 * Turns a search query into simple terms for text matching.
 * "Vietnamese restaurants" -> ["vietnamese", "restaurant"]
 * Plurals are trimmed so "restaurants" also matches "restaurant".
 */
export function searchTerms(query: string): string[] {
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}.'-]+/u)
    .map((w) => w.replace(/^[.'-]+|[.'-]+$/g, ""))
    .filter(Boolean);

  const meaningful = words.filter((w) => !STOP_WORDS.has(w));
  const terms = (meaningful.length ? meaningful : words).map((w) =>
    w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w,
  );
  return [...new Set(terms)].slice(0, 8);
}

/** Escapes characters that have special meaning in SQL LIKE patterns. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

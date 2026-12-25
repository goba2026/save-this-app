// Kept apart from types.ts so browser code can use it without also loading zod.

export const MAX_TAGS = 12;

export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const raw of tags) {
    const tag = raw.trim().replace(/^#/, "").replace(/\s+/g, " ").toLowerCase().slice(0, 40);
    if (tag) seen.add(tag);
  }
  return [...seen].slice(0, MAX_TAGS);
}

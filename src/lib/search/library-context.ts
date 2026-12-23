import { getItemStatusLabel } from "@/lib/item-status";
import { getItemTypeLabel } from "@/lib/item-types";
import type { Item } from "@/lib/items/types";

const clip = (text: string, max: number) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** One compact line per item, numbered from 1, for Claude to search through. */
export function formatItemForAi(item: Item, n: number): string {
  const parts = [getItemTypeLabel(item.type), clip(item.title, 120)];
  if (item.summary) parts.push(clip(item.summary, 220));
  if (item.kind === "note" && item.originalText && item.originalText !== item.title) {
    parts.push(`note: ${clip(item.originalText, 220)}`);
  }
  if (item.notes) parts.push(`my notes: ${clip(item.notes, 220)}`);
  if (item.tags.length) parts.push(`tags: ${item.tags.join(", ")}`);
  const details = Object.entries(item.metadata)
    .filter(([k, v]) => k !== "siteName" && (typeof v === "string" || typeof v === "number"))
    .map(([k, v]) => `${k}: ${clip(String(v), 80)}`);
  if (details.length) parts.push(details.join("; "));
  if (item.domain) parts.push(item.domain);
  parts.push(`saved ${item.createdAt.slice(0, 10)}`);
  if (item.status) parts.push(`status: ${getItemStatusLabel(item.status)}`);
  if (item.favorite) parts.push("★ favorite");
  return `[${n}] ${parts.join(" | ")}`;
}

export function formatLibraryForAi(items: Item[]): string {
  return items.map((item, i) => formatItemForAi(item, i + 1)).join("\n");
}

/** Maps Claude's item numbers back to items, dropping invalid and duplicate numbers. */
export function pickItems(items: Item[], numbers: number[], max = 30): Item[] {
  const seen = new Set<number>();
  const picked: Item[] = [];
  for (const n of numbers) {
    if (!Number.isInteger(n) || n < 1 || n > items.length || seen.has(n)) continue;
    seen.add(n);
    picked.push(items[n - 1]);
    if (picked.length >= max) break;
  }
  return picked;
}

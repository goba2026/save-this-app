import { getItemStatusLabel } from "@/lib/item-status";
import { getItemTypeLabel } from "@/lib/item-types";
import type { Collection, Item } from "./types";

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  // Prevent spreadsheet apps from treating cells as formulas.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** A spreadsheet-friendly copy of the library (opens in Excel, Numbers or Google Sheets). */
export function toCsv(items: Item[], collections: Collection[]): string {
  const names = new Map(collections.map((c) => [c.id, c.name]));
  const header = ["Title", "Type", "Status", "Favorite", "Link", "Summary", "Notes", "Tags", "Lists", "Saved"];
  const rows = items.map((item) => [
    item.title,
    getItemTypeLabel(item.type),
    item.status ? getItemStatusLabel(item.status) : "",
    item.favorite ? "Yes" : "",
    item.url ?? "",
    item.summary ?? (item.kind === "note" ? item.originalText : ""),
    item.notes ?? "",
    item.tags.join(", "),
    item.collectionIds.map((id) => names.get(id)).filter(Boolean).join(", "),
    item.createdAt.slice(0, 10),
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

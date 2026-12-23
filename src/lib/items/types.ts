import { z } from "zod";
import { ITEM_STATUS_IDS, type ItemStatus } from "@/lib/item-status";
import { ITEM_TYPE_IDS, type ItemType } from "@/lib/item-types";
import type { EnrichmentSource, ItemKind } from "@/db/schema";

/** The shape of an item as sent to the browser (dates as ISO strings). */
export interface Item {
  id: string;
  kind: ItemKind;
  url: string | null;
  originalText: string | null;
  title: string;
  description: string | null;
  summary: string | null;
  domain: string | null;
  faviconUrl: string | null;
  imageUrl: string | null;
  type: ItemType;
  tags: string[];
  metadata: Record<string, unknown>;
  notes: string | null;
  status: ItemStatus | null;
  collectionIds: string[];
  enrichedBy: EnrichmentSource;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TypeCounts = Partial<Record<ItemType, number>> & {
  all: number;
  favorites: number;
  statuses: Partial<Record<ItemStatus, number>>;
};

export interface Collection {
  id: string;
  name: string;
  count: number;
  /** Present when the list is shared publicly (read-only link). */
  shareToken: string | null;
}

export interface ItemFilters {
  q?: string;
  type?: ItemType;
  favorite?: boolean;
  status?: ItemStatus;
  collection?: string;
}

export const MAX_TAGS = 12;

export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const raw of tags) {
    const tag = raw.trim().replace(/^#/, "").replace(/\s+/g, " ").toLowerCase().slice(0, 40);
    if (tag) seen.add(tag);
  }
  return [...seen].slice(0, MAX_TAGS);
}

export const createItemSchema = z.object({
  // Shortcuts may send a list when several things are shared at once.
  input: z.preprocess(
    (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").join("\n") : v),
    z.string().trim().min(1, "Nothing to save").max(20_000),
  ),
});

export const updateItemSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    summary: z.string().trim().max(2000).nullable(),
    tags: z.array(z.string().max(60)).max(50).transform(normalizeTags),
    type: z.enum(ITEM_TYPE_IDS),
    favorite: z.boolean(),
    notes: z.string().trim().max(5000).nullable(),
    status: z.enum(ITEM_STATUS_IDS).nullable(),
    collectionIds: z.array(z.string().max(64)).max(100),
  })
  .partial();

export type UpdateItemInput = z.infer<typeof updateItemSchema>;

export const collectionNameSchema = z.object({
  name: z.string().trim().min(1, "Give the list a name").max(60),
});

const idList = z.array(z.string().min(1).max(64)).min(1).max(500);

/** Changes applied to many items at once. */
export const bulkActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), ids: idList, status: z.enum(ITEM_STATUS_IDS).nullable() }),
  z.object({ action: z.literal("favorite"), ids: idList, favorite: z.boolean() }),
  z.object({ action: z.literal("addToCollection"), ids: idList, collectionId: z.string().min(1).max(64) }),
  z.object({ action: z.literal("removeFromCollection"), ids: idList, collectionId: z.string().min(1).max(64) }),
  z.object({ action: z.literal("delete"), ids: idList }),
]);

export type BulkAction = z.infer<typeof bulkActionSchema>;

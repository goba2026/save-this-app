import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { ItemStatus } from "@/lib/item-status";
import type { ItemType } from "@/lib/item-types";

export type ItemKind = "link" | "note";
export type EnrichmentSource = "ai" | "rules" | "manual";

export const items = sqliteTable(
  "items",
  {
    id: text("id").primaryKey(),
    // What the user saved: a web link or a free-text note. Later: "image", "pdf", ...
    kind: text("kind").$type<ItemKind>().notNull(),
    url: text("url"),
    // Exactly what the user typed/pasted (for links, any extra text around the URL).
    originalText: text("original_text"),
    title: text("title").notNull(),
    description: text("description"),
    summary: text("summary"),
    domain: text("domain"),
    faviconUrl: text("favicon_url"),
    imageUrl: text("image_url"),
    type: text("type").$type<ItemType>().notNull().default("other"),
    tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    // Flexible, type-specific details (e.g. cuisine, location, price) extracted from pages or AI.
    metadata: text("metadata", { mode: "json" })
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'`),
    // Your own notes about the item (searchable).
    notes: text("notes"),
    status: text("status").$type<ItemStatus>(),
    enrichedBy: text("enriched_by").$type<EnrichmentSource>().notNull().default("rules"),
    favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    index("items_created_at_idx").on(t.createdAt),
    index("items_type_idx").on(t.type),
    index("items_url_idx").on(t.url),
  ],
);

export const collections = sqliteTable("collections", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  // Set when the list is shared: anyone with /s/<shareToken> can view it (read-only).
  shareToken: text("share_token").unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

// Which items are in which collections (an item can be in several).
export const itemCollections = sqliteTable(
  "item_collections",
  {
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    collectionId: text("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.collectionId] }), index("item_collections_collection_idx").on(t.collectionId)],
);

export type ItemRow = typeof items.$inferSelect;
export type CollectionRow = typeof collections.$inferSelect;
export type NewItemRow = typeof items.$inferInsert;

import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { collections, itemCollections, items, type ItemRow, type NewItemRow } from "@/db/schema";
import type { ItemStatus } from "@/lib/item-status";
import type { ItemType } from "@/lib/item-types";
import { escapeLike, searchTerms } from "@/lib/search/keywords";
import type { BulkAction, Collection, Item, ItemFilters, TypeCounts, UpdateItemInput } from "./types";

const SEARCHABLE_COLUMNS = [
  items.title,
  items.summary,
  items.description,
  items.originalText,
  items.notes,
  items.domain,
  items.url,
  items.tags,
  items.type,
];

function itemFrom(row: ItemRow, collectionIds: string[]): Item {
  return { ...row, collectionIds, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

/** Converts database rows to Items, looking up which collections each one is in. */
async function toItems(rows: ItemRow[]): Promise<Item[]> {
  if (rows.length === 0) return [];
  const links = await db
    .select()
    .from(itemCollections)
    .where(inArray(itemCollections.itemId, rows.map((r) => r.id)));
  const byItem = new Map<string, string[]>();
  for (const link of links) byItem.set(link.itemId, [...(byItem.get(link.itemId) ?? []), link.collectionId]);

  return rows.map((row) => itemFrom(row, byItem.get(row.id) ?? []));
}

async function toItem(row: ItemRow | undefined): Promise<Item | null> {
  return row ? (await toItems([row]))[0] : null;
}

/** One point for each search term found in any searchable field. */
function matchScore(query: string): SQL<number> | null {
  const terms = searchTerms(query);
  if (terms.length === 0) return null;
  const perTerm = terms.map((term) => {
    const pattern = `%${escapeLike(term)}%`;
    const anyField = or(...SEARCHABLE_COLUMNS.map((col) => sql`${col} LIKE ${pattern} ESCAPE '\\'`));
    return sql`(CASE WHEN ${anyField} THEN 1 ELSE 0 END)`;
  });
  return sql<number>`(${sql.join(perTerm, sql` + `)})`;
}

export async function listItems(filters: ItemFilters = {}, limit = 500): Promise<Item[]> {
  const conditions = [
    filters.type ? eq(items.type, filters.type) : undefined,
    filters.favorite ? eq(items.favorite, true) : undefined,
    filters.status ? eq(items.status, filters.status) : undefined,
    filters.collection
      ? inArray(
          items.id,
          db
            .select({ id: itemCollections.itemId })
            .from(itemCollections)
            .where(eq(itemCollections.collectionId, filters.collection)),
        )
      : undefined,
  ].filter(Boolean) as SQL[];

  const score = filters.q ? matchScore(filters.q) : null;
  if (!score) {
    const rows = await db
      .select()
      .from(items)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(items.createdAt))
      .limit(limit);
    return toItems(rows);
  }

  const rows = await db
    .select({ item: items, score: score })
    .from(items)
    .where(and(...conditions, sql`${score} > 0`))
    .orderBy(desc(score), desc(items.createdAt))
    .limit(limit);

  // Show items matching every word. If none do (e.g. "vietnamese downtown"),
  // show the items matching the most words instead of nothing.
  const best = rows[0]?.score ?? 0;
  return toItems(rows.filter((r) => r.score === best).map((r) => r.item));
}

export async function countItems(): Promise<TypeCounts> {
  const [byType, [favorites], byStatus] = await Promise.all([
    db.select({ type: items.type, n: count() }).from(items).groupBy(items.type),
    db.select({ n: count() }).from(items).where(eq(items.favorite, true)),
    db.select({ status: items.status, n: count() }).from(items).where(isNotNull(items.status)).groupBy(items.status),
  ]);
  const counts: TypeCounts = { all: 0, favorites: favorites?.n ?? 0, statuses: {} };
  for (const { type, n } of byType) {
    counts[type as ItemType] = n;
    counts.all += n;
  }
  for (const { status, n } of byStatus) counts.statuses[status as ItemStatus] = n;
  return counts;
}

export async function getItem(id: string): Promise<Item | null> {
  return toItem(await db.query.items.findFirst({ where: eq(items.id, id) }));
}

export async function findItemByUrl(url: string): Promise<Item | null> {
  return toItem(await db.query.items.findFirst({ where: eq(items.url, url) }));
}

export async function insertItem(
  data: Omit<NewItemRow, "id" | "createdAt" | "updatedAt">,
  createdAt = new Date(),
): Promise<Item> {
  const [row] = await db
    .insert(items)
    .values({ ...data, id: crypto.randomUUID(), createdAt, updatedAt: new Date() })
    .returning();
  // A brand-new id can't be in any list yet, so there is nothing to look up.
  return itemFrom(row, []);
}

export async function updateItem(
  id: string,
  { collectionIds, ...changes }: UpdateItemInput & Partial<Omit<NewItemRow, "id" | "createdAt">>,
): Promise<Item | null> {
  const [row] = await db
    .update(items)
    .set({ ...changes, updatedAt: new Date() })
    .where(eq(items.id, id))
    .returning();
  if (!row) return null;

  if (collectionIds) {
    // Only keep ids of collections that actually exist.
    const valid = collectionIds.length
      ? await db.select({ id: collections.id }).from(collections).where(inArray(collections.id, collectionIds))
      : [];
    await db.delete(itemCollections).where(eq(itemCollections.itemId, id));
    if (valid.length) {
      await db.insert(itemCollections).values(valid.map((c) => ({ itemId: id, collectionId: c.id })));
    }
  }
  return toItem(row);
}

export async function deleteItem(id: string): Promise<boolean> {
  await db.delete(itemCollections).where(eq(itemCollections.itemId, id));
  const deleted = await db.delete(items).where(eq(items.id, id)).returning({ id: items.id });
  return deleted.length > 0;
}

// --- Collections ---

export async function listCollections(): Promise<Collection[]> {
  return db
    .select({
      id: collections.id,
      name: collections.name,
      shareToken: collections.shareToken,
      count: count(itemCollections.itemId),
    })
    .from(collections)
    .leftJoin(itemCollections, eq(itemCollections.collectionId, collections.id))
    .groupBy(collections.id)
    .orderBy(asc(collections.name));
}

export async function createCollection(name: string): Promise<Collection> {
  const [row] = await db
    .insert(collections)
    .values({ id: crypto.randomUUID(), name, createdAt: new Date() })
    .returning();
  return { id: row.id, name: row.name, count: 0, shareToken: null };
}

export async function renameCollection(id: string, name: string): Promise<boolean> {
  const updated = await db.update(collections).set({ name }).where(eq(collections.id, id)).returning();
  return updated.length > 0;
}

/** Deletes a collection. The items in it are kept. */
export async function deleteCollection(id: string): Promise<boolean> {
  await db.delete(itemCollections).where(eq(itemCollections.collectionId, id));
  const deleted = await db.delete(collections).where(eq(collections.id, id)).returning();
  return deleted.length > 0;
}

/** Finds a list by name (ignoring capitalization), creating it if needed. */
export async function findOrCreateCollection(name: string): Promise<string> {
  const existing = await db
    .select({ id: collections.id })
    .from(collections)
    .where(sql`lower(${collections.name}) = lower(${name})`)
    .limit(1);
  return existing[0]?.id ?? (await createCollection(name)).id;
}

export async function addToCollections(itemId: string, collectionIds: string[]) {
  if (collectionIds.length === 0) return;
  await db
    .insert(itemCollections)
    .values(collectionIds.map((collectionId) => ({ itemId, collectionId })))
    .onConflictDoNothing();
}

/** Turns on sharing for a list and returns its link token (reusing an existing one). */
export async function shareCollection(id: string): Promise<string | null> {
  const existing = await db.query.collections.findFirst({ where: eq(collections.id, id) });
  if (!existing) return null;
  if (existing.shareToken) return existing.shareToken;
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString("base64url");
  await db.update(collections).set({ shareToken: token }).where(eq(collections.id, id));
  return token;
}

/** Turns sharing off; the old link stops working. */
export async function unshareCollection(id: string): Promise<boolean> {
  const updated = await db.update(collections).set({ shareToken: null }).where(eq(collections.id, id)).returning();
  return updated.length > 0;
}

export async function getSharedCollection(token: string) {
  const collection = await db.query.collections.findFirst({ where: eq(collections.shareToken, token) });
  if (!collection) return null;
  return { name: collection.name, items: await listItems({ collection: collection.id }, 1000) };
}

// --- Bulk actions ---

export async function applyBulkAction(action: BulkAction): Promise<number> {
  const { ids } = action;
  switch (action.action) {
    case "status":
      await db.update(items).set({ status: action.status, updatedAt: new Date() }).where(inArray(items.id, ids));
      break;
    case "favorite":
      await db.update(items).set({ favorite: action.favorite, updatedAt: new Date() }).where(inArray(items.id, ids));
      break;
    case "addToCollection":
      if (!(await db.query.collections.findFirst({ where: eq(collections.id, action.collectionId) }))) return 0;
      await db
        .insert(itemCollections)
        .values(ids.map((itemId) => ({ itemId, collectionId: action.collectionId })))
        .onConflictDoNothing();
      break;
    case "removeFromCollection":
      await db
        .delete(itemCollections)
        .where(and(eq(itemCollections.collectionId, action.collectionId), inArray(itemCollections.itemId, ids)));
      break;
    case "delete":
      await db.delete(itemCollections).where(inArray(itemCollections.itemId, ids));
      await db.delete(items).where(inArray(items.id, ids));
      break;
  }
  return ids.length;
}

// --- Export ---

export async function exportLibrary() {
  const [allItems, allCollections] = await Promise.all([
    db.select().from(items).orderBy(desc(items.createdAt)).then(toItems),
    listCollections(),
  ]);
  return { exportedAt: new Date().toISOString(), collections: allCollections, items: allItems };
}

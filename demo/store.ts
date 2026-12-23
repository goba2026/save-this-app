import { enrichWithRules } from "@/lib/enrich/rules";
import { emptyMetadata } from "@/lib/ingest/metadata";
import { parseInput } from "@/lib/ingest/parse-input";
import { parseMapsUrl } from "@/lib/ingest/special-sites";
import type { ItemStatus } from "@/lib/item-status";
import type { BulkAction, Collection, Item, ItemFilters, TypeCounts, UpdateItemInput } from "@/lib/items/types";
import { searchTerms } from "@/lib/search/keywords";
import { sampleData, type DemoData } from "./samples";

// The demo's library. It does what the server does in the real app
// (src/lib/items/repository.ts), but keeps everything in the visitor's browser.

export interface TextStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STORAGE_KEY = "save-this-demo";

export function createDemoStore(storage: TextStorage | null) {
  let memory: DemoData | null = null; // used when the browser won't save (e.g. private mode)

  function read(): DemoData {
    if (memory) return memory;
    try {
      const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "null") as DemoData | null;
      if (Array.isArray(saved?.items) && Array.isArray(saved.collections)) return saved;
    } catch {
      // Unreadable: start again from the samples.
    }
    const fresh = sampleData();
    write(fresh);
    return fresh;
  }

  function write(data: DemoData) {
    try {
      if (!storage) throw new Error("No storage");
      storage.setItem(STORAGE_KEY, JSON.stringify(data));
      memory = null;
    } catch {
      memory = data;
    }
  }

  function changeItems(ids: string[], change: (item: Item) => Item) {
    const data = read();
    const now = new Date().toISOString();
    write({
      ...data,
      items: data.items.map((item) => (ids.includes(item.id) ? { ...change(item), updatedAt: now } : item)),
    });
  }

  const find = (id: string) => {
    const item = read().items.find((i) => i.id === id);
    if (!item) throw new Error("Item not found");
    return item;
  };

  const store = {
    list(filters: ItemFilters = {}): Item[] {
      const matching = read()
        .items.filter(
          (i) =>
            (!filters.type || i.type === filters.type) &&
            (!filters.favorite || i.favorite) &&
            (!filters.status || i.status === filters.status) &&
            (!filters.collection || i.collectionIds.includes(filters.collection)),
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const terms = searchTerms(filters.q ?? "");
      if (terms.length === 0) return matching;
      // Show the items matching the most words, as the real search does.
      const scored = matching.map((item) => {
        const text = [item.title, item.summary, item.description, item.originalText, item.notes, item.domain, item.url, item.type, ...item.tags]
          .join("\n")
          .toLowerCase();
        return { item, score: terms.filter((t) => text.includes(t)).length };
      });
      const best = Math.max(0, ...scored.map((s) => s.score));
      return best === 0 ? [] : scored.filter((s) => s.score === best).map((s) => s.item);
    },

    counts(): TypeCounts {
      const { items } = read();
      const counts: TypeCounts = { all: items.length, favorites: items.filter((i) => i.favorite).length, statuses: {} };
      for (const item of items) {
        counts[item.type] = (counts[item.type] ?? 0) + 1;
        if (item.status) counts.statuses[item.status] = (counts.statuses[item.status as ItemStatus] ?? 0) + 1;
      }
      return counts;
    },

    collections(): Collection[] {
      const { items, collections } = read();
      return collections
        .map((c) => ({ ...c, count: items.filter((i) => i.collectionIds.includes(c.id)).length }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },

    /** Sorts the input with the app's built-in rules. The page itself is never fetched. */
    save(input: string): { item: Item; duplicate: boolean } {
      const parsed = parseInput(input);
      const url = parsed.kind === "link" ? parsed.url : null;
      const domain = parsed.kind === "link" ? parsed.domain : null;
      const extraText = parsed.kind === "link" ? parsed.extraText : null;
      const data = read();
      const existing = url ? data.items.find((i) => i.url === url) : undefined;
      if (existing) return { item: existing, duplicate: true };

      const place = url ? parseMapsUrl(url) : null;
      const page = emptyMetadata();
      if (place) {
        page.title = place.name;
        page.facts = { mapProvider: place.provider };
        if (place.lat !== null && place.lng !== null) {
          page.facts.latitude = String(place.lat);
          page.facts.longitude = String(place.lng);
        }
      }
      const enrichment = enrichWithRules({
        kind: parsed.kind,
        url,
        domain,
        userText: parsed.kind === "note" ? parsed.text : extraText,
        page,
      });
      const now = new Date().toISOString();
      const item: Item = {
        id: crypto.randomUUID(),
        kind: parsed.kind,
        url,
        originalText: parsed.kind === "note" ? parsed.text : extraText,
        title: enrichment.title,
        description: null,
        summary: enrichment.summary,
        domain,
        faviconUrl: null,
        imageUrl: null,
        type: enrichment.type,
        tags: enrichment.tags,
        metadata: enrichment.metadata,
        notes: extraText,
        status: null,
        collectionIds: [],
        enrichedBy: "rules",
        favorite: false,
        createdAt: now,
        updatedAt: now,
      };
      write({ ...data, items: [item, ...data.items] });
      return { item, duplicate: false };
    },

    update(id: string, changes: UpdateItemInput): Item {
      find(id);
      changeItems([id], (item) => ({ ...item, ...changes }));
      return find(id);
    },

    addCollection(name: string): Collection {
      const data = read();
      const collection = { id: crypto.randomUUID(), name: name.trim(), shareToken: null };
      write({ ...data, collections: [...data.collections, collection] });
      return { ...collection, count: 0 };
    },

    renameCollection(id: string, name: string) {
      const data = read();
      write({ ...data, collections: data.collections.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)) });
    },

    /** Deletes a list. The items in it are kept. */
    removeCollection(id: string) {
      const data = read();
      write({
        collections: data.collections.filter((c) => c.id !== id),
        items: data.items.map((i) => ({ ...i, collectionIds: i.collectionIds.filter((c) => c !== id) })),
      });
    },

    bulk(action: BulkAction) {
      const { ids } = action;
      switch (action.action) {
        case "status":
          return changeItems(ids, (i) => ({ ...i, status: action.status }));
        case "favorite":
          return changeItems(ids, (i) => ({ ...i, favorite: action.favorite }));
        case "addToCollection":
          return changeItems(ids, (i) => ({ ...i, collectionIds: [...new Set([...i.collectionIds, action.collectionId])] }));
        case "removeFromCollection":
          return changeItems(ids, (i) => ({ ...i, collectionIds: i.collectionIds.filter((c) => c !== action.collectionId) }));
        case "delete": {
          const data = read();
          write({ ...data, items: data.items.filter((i) => !ids.includes(i.id)) });
        }
      }
    },

    /** Back to the sample library. */
    reset() {
      write(sampleData());
    },
  };
  return store;
}

export type DemoStore = ReturnType<typeof createDemoStore>;

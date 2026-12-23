import type { ImportEntry } from "@/lib/import/parse";
import { createDemoStore } from "@/demo/store";
import type { BulkAction, Collection, Item, ItemFilters, TypeCounts, UpdateItemInput } from "@/lib/items/types";

// Demo version of the app's API client: the same functions, answered in the browser instead of by a server.

function browserStorage() {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export const demoStore = createDemoStore(browserStorage());

export async function fetchItems(
  filters: ItemFilters,
  signal?: AbortSignal,
): Promise<{ items: Item[]; counts: TypeCounts; collections: Collection[] }> {
  signal?.throwIfAborted();
  return { items: demoStore.list(filters), counts: demoStore.counts(), collections: demoStore.collections() };
}

export async function createItem(input: string) {
  return demoStore.save(input);
}

export async function refreshItemDetails(id: string): Promise<Item> {
  throw new Error(id ? "This demo can't read web pages. Your own copy can." : "Item not found");
}

export async function patchItem(id: string, changes: UpdateItemInput) {
  return demoStore.update(id, changes);
}

export async function removeItem(id: string) {
  demoStore.bulk({ action: "delete", ids: [id] });
}

export async function createCollection(name: string) {
  return demoStore.addCollection(name);
}

export async function renameCollection(id: string, name: string) {
  demoStore.renameCollection(id, name);
}

export async function deleteCollection(id: string) {
  demoStore.removeCollection(id);
}

export async function bulkUpdate(action: BulkAction, options?: { keepalive?: boolean }) {
  void options;
  demoStore.bulk(action);
}

// These need a server, so the demo hides or disables the buttons that would call them.
const unavailable = async (): Promise<never> => {
  throw new Error("This isn't available in the demo");
};

export const askLibrary: (query: string, filters: Omit<ItemFilters, "q">, signal?: AbortSignal) => Promise<{ answer: string; items: Item[] }> =
  unavailable;
export const importBatch: (entries: ImportEntry[], folderLists: boolean) => Promise<("added" | "duplicate" | "failed")[]> = unavailable;

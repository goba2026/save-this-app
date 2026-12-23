import type { ImportEntry } from "@/lib/import/parse";
import type { BulkAction, Collection, Item, ItemFilters, TypeCounts, UpdateItemInput } from "./types";

// Small helpers the browser uses to talk to /api/items.

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `Request failed (${res.status})`);
  }
  return (res.status === 204 ? null : await res.json()) as T;
}

export function fetchItems(filters: ItemFilters, signal?: AbortSignal) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.type) params.set("type", filters.type);
  if (filters.favorite) params.set("favorite", "1");
  if (filters.status) params.set("status", filters.status);
  if (filters.collection) params.set("collection", filters.collection);
  return request<{ items: Item[]; counts: TypeCounts; collections: Collection[] }>(`/api/items?${params}`, { signal });
}

export function createItem(input: string) {
  return request<{ item: Item; duplicate: boolean }>("/api/items", { method: "POST", body: JSON.stringify({ input }) });
}

export async function refreshItemDetails(id: string) {
  return (await request<{ item: Item }>(`/api/items/${id}/refresh`, { method: "POST" })).item;
}

export async function patchItem(id: string, changes: UpdateItemInput) {
  return (await request<{ item: Item }>(`/api/items/${id}`, { method: "PATCH", body: JSON.stringify(changes) })).item;
}

export async function removeItem(id: string, options?: { keepalive?: boolean }) {
  await request<null>(`/api/items/${id}`, { method: "DELETE", keepalive: options?.keepalive });
}

export async function createCollection(name: string) {
  return (await request<{ collection: Collection }>("/api/collections", { method: "POST", body: JSON.stringify({ name }) }))
    .collection;
}

export async function renameCollection(id: string, name: string) {
  await request(`/api/collections/${id}`, { method: "PATCH", body: JSON.stringify({ name }) });
}

export async function deleteCollection(id: string) {
  await request<null>(`/api/collections/${id}`, { method: "DELETE" });
}

export function askLibrary(query: string, filters: Omit<ItemFilters, "q">, signal?: AbortSignal) {
  return request<{ answer: string; items: Item[] }>("/api/search", {
    method: "POST",
    body: JSON.stringify({ query, ...filters }),
    signal,
  });
}

export async function bulkUpdate(action: BulkAction, options?: { keepalive?: boolean }) {
  await request("/api/items/bulk", { method: "POST", body: JSON.stringify(action), keepalive: options?.keepalive });
}

export async function shareCollection(id: string) {
  return (await request<{ shareToken: string }>(`/api/collections/${id}/share`, { method: "POST" })).shareToken;
}

export async function unshareCollection(id: string) {
  await request<null>(`/api/collections/${id}/share`, { method: "DELETE" });
}

export async function importBatch(entries: ImportEntry[], folderLists: boolean) {
  return (
    await request<{ results: ("added" | "duplicate" | "failed")[] }>("/api/import", {
      method: "POST",
      body: JSON.stringify({ entries, folderLists }),
    })
  ).results;
}

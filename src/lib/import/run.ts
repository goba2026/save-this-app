import "server-only";
import { enrich } from "@/lib/enrich";
import { addCoordinates } from "@/lib/ingest/geocode";
import { emptyMetadata, gatherPageDetails } from "@/lib/ingest/page-details";
import { cleanUrl, domainOf } from "@/lib/ingest/parse-input";
import { parseMapsUrl } from "@/lib/ingest/special-sites";
import { addToCollections, findItemByUrl, findOrCreateCollection, insertItem } from "@/lib/items/repository";
import { normalizeTags } from "@/lib/items/types";
import type { ImportEntry } from "./parse";

export type ImportOutcome = "added" | "duplicate" | "failed";

export interface ImportOptions {
  /** Turn bookmark folders / Google Maps lists into lists in Save This. */
  folderLists: boolean;
}

/** Imports a small batch of entries and reports what happened to each. */
export async function importEntries(entries: ImportEntry[], options: ImportOptions): Promise<ImportOutcome[]> {
  // Resolve list names one at a time so two entries never create the same list twice.
  const listIds = new Map<string, string>();
  const names = new Set<string>();
  for (const e of entries) {
    if (e.restore) e.restore.lists.forEach((n) => names.add(n));
    else if (options.folderLists && e.folder) names.add(e.folder);
  }
  for (const name of names) listIds.set(name.toLowerCase(), await findOrCreateCollection(name));
  const idsFor = (names: string[]) => names.map((n) => listIds.get(n.toLowerCase())).filter((id): id is string => !!id);

  const seenInBatch = new Set<string>();
  return Promise.all(
    entries.map(async (entry): Promise<ImportOutcome> => {
      try {
        const url = entry.url ? cleanUrl(entry.url) : null;
        if (url) {
          // The same link twice in one batch would slip past the database check, since both run at once.
          if (seenInBatch.has(url)) return "duplicate";
          seenInBatch.add(url);
          if (await findItemByUrl(url)) return "duplicate";
        }
        const item = entry.restore ? await restoreEntry(entry, url) : url ? await importLink(entry, url) : null;
        if (!item) return "failed";
        await addToCollections(item.id, idsFor(entry.restore ? entry.restore.lists : entry.folder && options.folderLists ? [entry.folder] : []));
        return "added";
      } catch (error) {
        console.error("[import] entry failed:", entry.url ?? entry.title, error);
        return "failed";
      }
    }),
  );
}

function restoreEntry(entry: ImportEntry, url: string | null) {
  const r = entry.restore!;
  const createdAt = new Date(r.createdAt);
  return insertItem(
    {
      kind: r.kind,
      url,
      originalText: r.originalText,
      title: entry.title ?? "Untitled",
      description: r.description,
      summary: r.summary,
      domain: r.domain,
      faviconUrl: r.faviconUrl,
      imageUrl: r.imageUrl,
      type: r.type,
      tags: normalizeTags(r.tags),
      metadata: r.metadata,
      notes: r.notes,
      status: r.status,
      favorite: r.favorite,
      enrichedBy: "manual",
    },
    Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
  );
}

async function importLink(entry: ImportEntry, url: string) {
  const known: Record<string, string> = {};
  if (entry.address) known.address = entry.address;
  if (entry.latitude !== undefined && entry.longitude !== undefined) {
    known.latitude = String(entry.latitude);
    known.longitude = String(entry.longitude);
  }

  // Saved map places already carry their name and location, and map pages don't add much.
  const mapPlace = parseMapsUrl(url);
  if (mapPlace && mapPlace.lat !== null && mapPlace.lng !== null && !known.latitude) {
    known.latitude = String(mapPlace.lat);
    known.longitude = String(mapPlace.lng);
  }
  const isPlace = Boolean(mapPlace) || Boolean(known.latitude);
  const page = isPlace
    ? {
        ...emptyMetadata(),
        title: entry.title ?? mapPlace?.name ?? null,
        facts: { ...known, mapProvider: mapPlace?.provider ?? "Google Maps" },
      }
    : await gatherPageDetails(url);

  const domain = domainOf(url);
  const { enrichment, source } = await enrich({
    kind: "link",
    url,
    domain,
    userText: entry.note ?? null,
    // Fall back to the bookmark's own title when the page didn't give one.
    page: { ...page, title: page.title ?? entry.title ?? null, facts: { ...page.facts, ...known } },
  });

  return insertItem({
    kind: "link",
    url,
    originalText: entry.note ?? null,
    notes: entry.note ?? null,
    title: enrichment.title,
    description: page.description,
    summary: enrichment.summary,
    domain,
    faviconUrl: page.faviconUrl,
    imageUrl: page.imageUrl,
    type: enrichment.type,
    tags: enrichment.tags,
    metadata: await addCoordinates(enrichment.metadata),
    enrichedBy: source,
  });
}

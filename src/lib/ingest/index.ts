import "server-only";
import { enrich } from "@/lib/enrich";
import { findItemByUrl, getItem, insertItem, updateItem } from "@/lib/items/repository";
import type { Item } from "@/lib/items/types";
import { addCoordinates } from "./geocode";
import { emptyMetadata, gatherPageDetails } from "./page-details";
import { domainOf, parseInput } from "./parse-input";

export interface SaveResult {
  item: Item;
  /** True when this link was already in the library (nothing new was created). */
  duplicate: boolean;
}

/**
 * The saving pipeline: understand the input → fetch page details → classify → store.
 * Every source (web app, iPhone Shortcut, future extensions) ends up here.
 */
export async function saveInput(raw: string): Promise<SaveResult> {
  const parsed = parseInput(raw);

  if (parsed.kind === "note") {
    const { enrichment, source } = await enrich({
      kind: "note",
      url: null,
      domain: null,
      userText: parsed.text,
      page: emptyMetadata(),
    });
    const item = await insertItem({
      kind: "note",
      originalText: parsed.text,
      title: enrichment.title,
      summary: enrichment.summary,
      type: enrichment.type,
      tags: enrichment.tags,
      metadata: enrichment.metadata,
      enrichedBy: source,
    });
    return { item, duplicate: false };
  }

  const existing = await findItemByUrl(parsed.url);
  if (existing) {
    // Keep any new comment the user typed alongside the link.
    if (parsed.extraText && !existing.notes?.includes(parsed.extraText)) {
      const notes = [existing.notes, parsed.extraText].filter(Boolean).join("\n\n");
      return { item: (await updateItem(existing.id, { notes }))!, duplicate: true };
    }
    return { item: existing, duplicate: true };
  }

  const page = await gatherPageDetails(parsed.url);
  const { enrichment, source } = await enrich({
    kind: "link",
    url: parsed.url,
    domain: parsed.domain,
    userText: parsed.extraText,
    page,
  });

  const item = await insertItem({
    kind: "link",
    url: parsed.url,
    originalText: parsed.extraText,
    notes: parsed.extraText,
    title: enrichment.title,
    description: page.description,
    summary: enrichment.summary,
    domain: parsed.domain,
    faviconUrl: page.faviconUrl,
    imageUrl: page.imageUrl,
    type: enrichment.type,
    tags: enrichment.tags,
    metadata: await addCoordinates(enrichment.metadata),
    enrichedBy: source,
  });
  return { item, duplicate: false };
}

/**
 * Re-reads a link (or re-organizes a note) and replaces the automatic details:
 * title, summary, type, tags, images and extracted facts. Your notes, status,
 * favorite and collections are kept.
 */
export async function refreshItem(id: string): Promise<Item | null> {
  const item = await getItem(id);
  if (!item) return null;

  if (item.kind === "note" || !item.url) {
    const { enrichment, source } = await enrich({
      kind: "note",
      url: null,
      domain: null,
      userText: item.originalText ?? item.title,
      page: emptyMetadata(),
    });
    return updateItem(id, {
      title: enrichment.title,
      summary: enrichment.summary,
      tags: enrichment.tags,
      metadata: enrichment.metadata,
      enrichedBy: source,
    });
  }

  const page = await gatherPageDetails(item.url);
  const { enrichment, source } = await enrich({
    kind: "link",
    url: item.url,
    domain: item.domain ?? domainOf(item.url),
    userText: item.originalText,
    page,
  });
  return updateItem(id, {
    title: enrichment.title,
    description: page.description,
    summary: enrichment.summary,
    faviconUrl: page.faviconUrl,
    imageUrl: page.imageUrl,
    type: enrichment.type,
    tags: enrichment.tags,
    metadata: await addCoordinates(enrichment.metadata),
    enrichedBy: source,
  });
}

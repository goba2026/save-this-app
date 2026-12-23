import { z } from "zod";
import { ITEM_STATUS_IDS, isItemStatus } from "@/lib/item-status";
import { ITEM_TYPE_IDS, isItemType } from "@/lib/item-types";

// Reads files exported from other apps into a common list of things to import.
// Runs in the browser, so large files are never uploaded in one go.

export const importEntrySchema = z.object({
  url: z.string().url().max(4000).optional(),
  title: z.string().max(500).optional(),
  note: z.string().max(5000).optional(),
  /** Folder or list the entry came from; can become a list in Save This. */
  folder: z.string().max(100).optional(),
  address: z.string().max(500).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  /** Present when restoring a Save This backup: the item is stored exactly as it was. */
  restore: z
    .object({
      kind: z.enum(["link", "note"]),
      originalText: z.string().max(20_000).nullable(),
      summary: z.string().max(2000).nullable(),
      description: z.string().max(2000).nullable(),
      domain: z.string().max(300).nullable(),
      faviconUrl: z.string().max(4000).nullable(),
      imageUrl: z.string().max(4000).nullable(),
      type: z.enum(ITEM_TYPE_IDS),
      tags: z.array(z.string().max(60)).max(50),
      metadata: z.record(z.string(), z.unknown()),
      notes: z.string().max(5000).nullable(),
      status: z.enum(ITEM_STATUS_IDS).nullable(),
      favorite: z.boolean(),
      createdAt: z.string().max(40),
      lists: z.array(z.string().max(100)).max(100),
    })
    .optional(),
});

export type ImportEntry = z.infer<typeof importEntrySchema>;

export type ImportFormat = "bookmarks" | "google-maps-csv" | "google-maps-json" | "save-this-backup" | "links";

export const FORMAT_LABELS: Record<ImportFormat, string> = {
  bookmarks: "Browser bookmarks",
  "google-maps-csv": "Google Maps saved list",
  "google-maps-json": "Google Maps saved places",
  "save-this-backup": "Save This backup",
  links: "List of links",
};

// Generic folder names that aren't worth turning into lists.
const GENERIC_FOLDERS = /^(bookmarks( bar| menu)?|favorites( bar)?|other bookmarks|mobile bookmarks|imported|reading list)$/i;

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

const isWebUrl = (u: string | undefined): u is string => {
  if (!u) return false;
  try {
    const { protocol } = new URL(u);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

/** Netscape bookmark files — what Safari, Chrome, Firefox and Edge export. */
export function parseBookmarksHtml(html: string): ImportEntry[] {
  const entries: ImportEntry[] = [];
  const folders: string[] = [];
  let pendingFolder: string | null = null;
  const token = /<h3[^>]*>([\s\S]*?)<\/h3>|<dl[^>]*>|<\/dl>|<a\s([^>]*)>([\s\S]*?)<\/a>/gi;

  for (const m of html.matchAll(token)) {
    const [whole, folderName, attrs, linkText] = m;
    const tag = whole.slice(0, 4).toLowerCase();
    if (folderName !== undefined) {
      pendingFolder = decodeEntities(folderName.replace(/<[^>]+>/g, "")).trim();
    } else if (tag.startsWith("<dl")) {
      folders.push(pendingFolder ?? "");
      pendingFolder = null;
    } else if (tag.startsWith("</dl")) {
      folders.pop();
    } else if (attrs !== undefined) {
      const href = attrs.match(/href\s*=\s*"([^"]*)"/i)?.[1];
      const url = href ? decodeEntities(href) : undefined;
      if (!isWebUrl(url)) continue;
      const folder = [...folders].reverse().find((f) => f && !GENERIC_FOLDERS.test(f));
      const title = decodeEntities(linkText.replace(/<[^>]+>/g, "")).trim();
      entries.push({ url, title: title || undefined, folder });
    }
  }
  return entries;
}

/** Minimal CSV reader that handles quoted fields, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^﻿/, "");
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim()));
}

/** Google Takeout saved lists (one CSV per list, named after the list), or any CSV with a URL column. */
export function parseLinksCsv(text: string, listName?: string): ImportEntry[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const urlCol = col("url", "link", "google maps url");
  const titleCol = col("title", "name");
  const noteCol = col("note", "notes", "comment", "comments");
  if (urlCol < 0) return [];
  return rows
    .map((r): ImportEntry => ({
      url: r[urlCol]?.trim(),
      title: r[titleCol]?.trim() || undefined,
      note: (noteCol >= 0 ? r[noteCol]?.trim() : "") || undefined,
      folder: listName,
    }))
    .filter((e) => isWebUrl(e.url));
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" ? (v as Json) : {});
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Google Takeout "Saved Places.json" (GeoJSON). */
export function parseSavedPlacesJson(data: Json): ImportEntry[] {
  const features = Array.isArray(data.features) ? data.features : [];
  return features.flatMap((f): ImportEntry[] => {
    const props = obj(obj(f).properties);
    const location = obj(props.Location ?? props.location);
    const coords = obj(obj(f).geometry).coordinates;
    const [lng, lat] = Array.isArray(coords) ? coords.map(Number) : [];
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
    const url = str(props["Google Maps URL"]) ?? str(props.google_maps_url) ?? str(props.url);
    const title = str(location["Business Name"]) ?? str(props.Title) ?? str(props.name) ?? str(location.Address);
    if (!isWebUrl(url) && !title) return [];
    return [
      {
        url: isWebUrl(url) ? url : undefined,
        title,
        address: str(location.Address) ?? str(props.address),
        note: str(props.Comment) ?? str(props.comment),
        folder: "Saved places",
        ...(hasCoords ? { latitude: lat, longitude: lng } : {}),
      },
    ];
  });
}

/** A Save This backup (from ⋯ → Download full backup). */
export function parseBackupJson(data: Json): ImportEntry[] {
  const lists = new Map(
    (Array.isArray(data.collections) ? data.collections : []).map((c) => [str(obj(c).id), str(obj(c).name)]),
  );
  const items = Array.isArray(data.items) ? data.items : [];
  return items.flatMap((raw): ImportEntry[] => {
    const i = obj(raw);
    const title = str(i.title);
    if (!title) return [];
    const ids = Array.isArray(i.collectionIds) ? i.collectionIds : [];
    const nullable = (v: unknown) => (typeof v === "string" ? v : null);
    return [
      {
        url: isWebUrl(str(i.url)) ? str(i.url) : undefined,
        title,
        restore: {
          kind: i.kind === "note" ? "note" : "link",
          originalText: nullable(i.originalText),
          summary: nullable(i.summary),
          description: nullable(i.description),
          domain: nullable(i.domain),
          faviconUrl: nullable(i.faviconUrl),
          imageUrl: nullable(i.imageUrl),
          type: isItemType(i.type) ? i.type : "other",
          tags: Array.isArray(i.tags) ? i.tags.filter((t): t is string => typeof t === "string") : [],
          metadata: obj(i.metadata),
          notes: nullable(i.notes),
          status: isItemStatus(i.status) ? i.status : null,
          favorite: i.favorite === true,
          createdAt: str(i.createdAt) ?? new Date().toISOString(),
          lists: ids.map((id) => lists.get(str(id))).filter((n): n is string => Boolean(n)),
        },
      },
    ];
  });
}

/** Any text with links in it: one entry per link. */
export function parsePlainLinks(text: string): ImportEntry[] {
  const urls = text.match(/https?:\/\/[^\s<>"'`]+/g) ?? [];
  return [...new Set(urls.map((u) => u.replace(/[),.;:!?\]]+$/, "")))].filter(isWebUrl).map((url) => ({ url }));
}

/** Works out what kind of file this is and reads it. */
export function parseImportFile(fileName: string, text: string): { format: ImportFormat; entries: ImportEntry[] } {
  const name = fileName.toLowerCase();
  const trimmed = text.trimStart();

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const data = obj(JSON.parse(text));
      if (Array.isArray(data.items)) return { format: "save-this-backup", entries: parseBackupJson(data) };
      if (Array.isArray(data.features)) return { format: "google-maps-json", entries: parseSavedPlacesJson(data) };
    } catch {
      // Not valid JSON; fall through to finding links in the text.
    }
  }
  if (/<!doctype netscape-bookmark-file|<dl[\s>]/i.test(trimmed.slice(0, 2000)) || name.endsWith(".html") || name.endsWith(".htm")) {
    const entries = parseBookmarksHtml(text);
    if (entries.length) return { format: "bookmarks", entries };
  }
  if (name.endsWith(".csv")) {
    const listName = fileName.replace(/\.csv$/i, "").trim() || undefined;
    const entries = parseLinksCsv(text, listName);
    if (entries.length) return { format: "google-maps-csv", entries };
  }
  return { format: "links", entries: parsePlainLinks(text) };
}

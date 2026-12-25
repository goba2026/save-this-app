import { z } from "zod";
import { ITEM_STATUS_IDS } from "@/lib/item-status";
import { ITEM_TYPE_IDS } from "@/lib/item-types";

// Kept apart from parse.ts, which runs in the browser and shouldn't load zod.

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

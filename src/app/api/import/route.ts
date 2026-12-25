import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { rejectUnauthorized } from "@/lib/auth";
import { importEntries } from "@/lib/import/run";
import { importEntrySchema } from "@/lib/import/schema";

// The browser sends imports in small batches so each request finishes quickly.
const MAX_BATCH = 10;

const importSchema = z.object({
  entries: z.array(importEntrySchema).min(1).max(MAX_BATCH),
  folderLists: z.boolean().default(true),
});

// POST /api/import  { entries: [...], folderLists: true }
export async function POST(request: NextRequest) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const parsed = importSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid import data" }, { status: 400 });

  const results = await importEntries(parsed.data.entries, { folderLists: parsed.data.folderLists });
  return NextResponse.json({ results });
}

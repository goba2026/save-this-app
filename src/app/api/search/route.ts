import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isAiConfigured } from "@/lib/anthropic";
import { rejectUnauthorized } from "@/lib/auth";
import { ITEM_TYPE_IDS } from "@/lib/item-types";
import { aiSearch } from "@/lib/search/ai-search";

const searchSchema = z.object({
  query: z.string().trim().min(1).max(500),
  type: z.enum(ITEM_TYPE_IDS).optional(),
  favorite: z.boolean().optional(),
});

// POST /api/search  { "query": "hotels I saved for Japan" }
export async function POST(request: NextRequest) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;

  if (!isAiConfigured()) {
    return NextResponse.json({ error: "AI search needs an Anthropic API key (see README)." }, { status: 400 });
  }
  const parsed = searchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid search" }, { status: 400 });

  const { query, ...filters } = parsed.data;
  try {
    return NextResponse.json(await aiSearch(query, filters));
  } catch (error) {
    console.error("[POST /api/search] failed:", error);
    return NextResponse.json({ error: "AI search failed. Try again, or use keyword search." }, { status: 502 });
  }
}

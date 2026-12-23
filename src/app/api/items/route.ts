import { NextResponse, type NextRequest } from "next/server";
import { rejectUnauthorized } from "@/lib/auth";
import { isItemStatus } from "@/lib/item-status";
import { isItemType } from "@/lib/item-types";
import { saveInput } from "@/lib/ingest";
import { countItems, listCollections, listItems } from "@/lib/items/repository";
import { createItemSchema } from "@/lib/items/types";

// GET /api/items?q=vietnamese&type=restaurant&favorite=1&status=todo&collection=<id>
export async function GET(request: NextRequest) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const params = request.nextUrl.searchParams;
  const type = params.get("type");
  const status = params.get("status");
  const [items, counts, collections] = await Promise.all([
    listItems({
      q: params.get("q")?.trim() || undefined,
      type: isItemType(type) ? type : undefined,
      favorite: params.get("favorite") === "1",
      status: isItemStatus(status) ? status : undefined,
      collection: params.get("collection") || undefined,
    }),
    countItems(),
    listCollections(),
  ]);
  return NextResponse.json({ items, counts, collections });
}

// POST /api/items  { "input": "https://..." or "any text" }
export async function POST(request: NextRequest) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  // Accept JSON ({"input": "..."}) or a plain-text body.
  const body = request.headers.get("content-type")?.includes("application/json")
    ? await request.json().catch(() => null)
    : { input: await request.text().catch(() => "") };
  const parsed = createItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  try {
    const { item, duplicate } = await saveInput(parsed.data.input);
    return NextResponse.json({ item, duplicate }, { status: duplicate ? 200 : 201 });
  } catch (error) {
    console.error("[POST /api/items] failed:", error);
    return NextResponse.json({ error: "Could not save this item" }, { status: 500 });
  }
}

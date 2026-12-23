import { NextResponse, type NextRequest } from "next/server";
import { rejectUnauthorized } from "@/lib/auth";
import { refreshItem } from "@/lib/ingest";

// POST /api/items/<id>/refresh — re-read the page and redo the automatic details.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/items/[id]/refresh">) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    const item = await refreshItem(id);
    return item ? NextResponse.json({ item }) : NextResponse.json({ error: "Item not found" }, { status: 404 });
  } catch (error) {
    console.error("[refresh] failed:", error);
    return NextResponse.json({ error: "Couldn't refresh this item" }, { status: 500 });
  }
}

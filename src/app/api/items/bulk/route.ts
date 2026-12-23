import { NextResponse, type NextRequest } from "next/server";
import { rejectUnauthorized } from "@/lib/auth";
import { applyBulkAction } from "@/lib/items/repository";
import { bulkActionSchema } from "@/lib/items/types";

// POST /api/items/bulk  { "action": "status", "ids": [...], "status": "todo" }
export async function POST(request: NextRequest) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const parsed = bulkActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid bulk action" }, { status: 400 });
  return NextResponse.json({ updated: await applyBulkAction(parsed.data) });
}

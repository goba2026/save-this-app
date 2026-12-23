import { NextResponse, type NextRequest } from "next/server";
import { rejectUnauthorized } from "@/lib/auth";
import { shareCollection, unshareCollection } from "@/lib/items/repository";

// POST: turn on a read-only share link for this list. DELETE: turn it off.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/collections/[id]/share">) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const token = await shareCollection((await ctx.params).id);
  return token ? NextResponse.json({ shareToken: token }) : NextResponse.json({ error: "List not found" }, { status: 404 });
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/collections/[id]/share">) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  return (await unshareCollection((await ctx.params).id))
    ? new NextResponse(null, { status: 204 })
    : NextResponse.json({ error: "List not found" }, { status: 404 });
}

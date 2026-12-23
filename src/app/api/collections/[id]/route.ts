import { NextResponse, type NextRequest } from "next/server";
import { rejectUnauthorized } from "@/lib/auth";
import { deleteCollection, renameCollection } from "@/lib/items/repository";
import { collectionNameSchema } from "@/lib/items/types";

const notFound = () => NextResponse.json({ error: "List not found" }, { status: 404 });

// PATCH /api/collections/<id>  { "name": "New name" }
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/collections/[id]">) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  const parsed = collectionNameSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid name" }, { status: 400 });
  }
  return (await renameCollection(id, parsed.data.name)) ? NextResponse.json({ ok: true }) : notFound();
}

// DELETE /api/collections/<id> — removes the list; the items in it are kept.
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/collections/[id]">) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  return (await deleteCollection(id)) ? new NextResponse(null, { status: 204 }) : notFound();
}

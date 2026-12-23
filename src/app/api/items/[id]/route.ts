import { NextResponse, type NextRequest } from "next/server";
import { rejectUnauthorized } from "@/lib/auth";
import { deleteItem, getItem, updateItem } from "@/lib/items/repository";
import { updateItemSchema } from "@/lib/items/types";

const notFound = () => NextResponse.json({ error: "Item not found" }, { status: 404 });

export async function GET(request: NextRequest, ctx: RouteContext<"/api/items/[id]">) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  const item = await getItem(id);
  return item ? NextResponse.json({ item }) : notFound();
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/items/[id]">) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  const parsed = updateItemSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid changes" }, { status: 400 });
  }
  const item = await updateItem(id, parsed.data);
  return item ? NextResponse.json({ item }) : notFound();
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/items/[id]">) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  return (await deleteItem(id)) ? new NextResponse(null, { status: 204 }) : notFound();
}

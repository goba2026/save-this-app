import { NextResponse, type NextRequest } from "next/server";
import { rejectUnauthorized } from "@/lib/auth";
import { createCollection, listCollections } from "@/lib/items/repository";
import { collectionNameSchema } from "@/lib/items/types";

export async function GET(request: NextRequest) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  return NextResponse.json({ collections: await listCollections() });
}

// POST /api/collections  { "name": "Japan trip" }
export async function POST(request: NextRequest) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;
  const parsed = collectionNameSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid name" }, { status: 400 });
  }
  return NextResponse.json({ collection: await createCollection(parsed.data.name) }, { status: 201 });
}

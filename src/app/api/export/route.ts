import type { NextRequest } from "next/server";
import { rejectUnauthorized } from "@/lib/auth";
import { toCsv } from "@/lib/items/export";
import { exportLibrary } from "@/lib/items/repository";

// GET /api/export?format=json|csv — download a backup of the whole library.
export async function GET(request: NextRequest) {
  const denied = await rejectUnauthorized(request);
  if (denied) return denied;

  const data = await exportLibrary();
  const date = data.exportedAt.slice(0, 10);
  const csv = request.nextUrl.searchParams.get("format") === "csv";
  // A byte-order mark helps Excel open accented characters correctly.
  const body = csv ? `﻿${toCsv(data.items, data.collections)}` : JSON.stringify(data, null, 2);

  return new Response(body, {
    headers: {
      "Content-Type": csv ? "text/csv; charset=utf-8" : "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="save-this-${date}.${csv ? "csv" : "json"}"`,
      "Cache-Control": "no-store",
    },
  });
}

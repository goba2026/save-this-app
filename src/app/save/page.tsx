import type { Metadata } from "next";
import { connection } from "next/server";
import { requireSignedIn } from "@/lib/session";
import { QuickSave } from "./quick-save";

export const metadata: Metadata = { title: "Saving… · Save This" };

// Opened by the "Save This" browser button: saves the page you were on, then closes.
export default async function SavePage({ searchParams }: PageProps<"/save">) {
  await connection();
  const { url, text } = await searchParams;
  const input = [typeof text === "string" ? text : "", typeof url === "string" ? url : ""].join(" ").trim();
  await requireSignedIn(`/save?${new URLSearchParams({ ...(typeof url === "string" && { url }), ...(typeof text === "string" && { text }) })}`);
  return <QuickSave input={input} />;
}

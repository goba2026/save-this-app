import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ItemCard, ItemGrid } from "@/components/item-card";
import { Logo } from "@/components/logo";
import { getSharedCollection } from "@/lib/items/repository";

// A read-only view of one list, for anyone with the link. Your notes, status and
// favorites stay private.

export async function generateMetadata({ params }: PageProps<"/s/[token]">): Promise<Metadata> {
  await connection();
  const shared = await getSharedCollection((await params).token);
  return {
    title: shared ? `${shared.name} · Save This` : "List not found · Save This",
    robots: { index: false, follow: false },
  };
}

export default async function SharedListPage({ params }: PageProps<"/s/[token]">) {
  await connection();
  const shared = await getSharedCollection((await params).token);
  if (!shared) notFound();
  // Strip private fields before anything is sent to the browser.
  const items = shared.items.map((item) => ({
    ...item,
    notes: null,
    status: null,
    favorite: false,
    originalText: item.kind === "note" ? item.originalText : null,
    collectionIds: [],
  }));

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 sm:px-6">
      <header className="flex h-16 items-center gap-2.5 sm:h-20">
        <Logo />
        <span className="text-[15px] font-semibold tracking-[-0.01em]">Save This</span>
      </header>
      <main className="pt-6 sm:pt-10">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Shared list</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em]">{shared.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {items.length} item{items.length === 1 ? "" : "s"}
        </p>
        <div className="mt-8">
          {items.length ? (
            <ItemGrid>
              {items.map((item) => (
                <ItemCard key={item.id} item={item} publicView />
              ))}
            </ItemGrid>
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">This list is empty.</p>
          )}
        </div>
      </main>
    </div>
  );
}

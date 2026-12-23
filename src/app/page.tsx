import { cookies } from "next/headers";
import { connection } from "next/server";
import { AppHeader } from "@/components/app-header";
import { Library } from "@/components/library/library";
import { isAiConfigured } from "@/lib/anthropic";
import { countItems, listCollections, listItems } from "@/lib/items/repository";
import { LAYOUT_COOKIE, parseLayout } from "@/lib/layout";
import { requireSignedIn } from "@/lib/session";

export default async function Home() {
  await connection(); // Always read fresh data from the database.
  await requireSignedIn();
  const [items, counts, collections] = await Promise.all([listItems(), countItems(), listCollections()]);
  const layout = parseLayout((await cookies()).get(LAYOUT_COOKIE)?.value);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 sm:px-6">
      <AppHeader />
      <main className="pt-4 sm:pt-10">
        <Library
          initialItems={items}
          initialCounts={counts}
          initialCollections={collections}
          initialLayout={layout}
          aiEnabled={isAiConfigured()}
        />
      </main>
    </div>
  );
}

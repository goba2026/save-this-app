import { ListIcon, SearchXIcon, StarIcon } from "lucide-react";
import { TypeIcon } from "@/components/type-icon";
import type { ItemType } from "@/lib/item-types";

const EXAMPLES: { type: ItemType; text: string }[] = [
  { type: "restaurant", text: "A restaurant someone recommended" },
  { type: "article", text: "An article to read later" },
  { type: "product", text: "Something you might buy" },
  { type: "note", text: "A thought you don't want to lose" },
];

export function EmptyLibrary() {
  return (
    <div className="px-4 py-16 text-center">
      <h2 className="text-base font-medium">Your library is empty</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
        Paste a link or jot down a thought above. It&apos;ll be organized automatically so you can find it later.
      </p>
      <ul className="mx-auto mt-8 grid max-w-md gap-2 text-left sm:grid-cols-2">
        {EXAMPLES.map((ex) => (
          <li key={ex.type} className="flex items-center gap-2.5 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
            <TypeIcon type={ex.type} className="shrink-0" />
            {ex.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NoResults({
  query,
  favorites,
  listName,
  onReset,
}: {
  query: string;
  favorites: boolean;
  listName?: string;
  onReset: () => void;
}) {
  const Icon = query ? SearchXIcon : listName ? ListIcon : favorites ? StarIcon : SearchXIcon;
  const [title, hint] = query
    ? [<>No results for &ldquo;{query}&rdquo;</>, "Try different words, or look in all items."]
    : listName
      ? ["This list is empty", "Open any item and choose this list under “Lists” to add it."]
      : favorites
        ? ["No favorites yet", "Star items you want to keep close at hand."]
        : ["Nothing here yet", "Try a different filter, or look in all items."];
  return (
    <div className="px-4 py-16 text-center">
      <Icon className="mx-auto size-5 text-muted-foreground" strokeWidth={1.75} />
      <h2 className="mt-3 text-sm font-medium">{title}</h2>
      <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">{hint}</p>
      <button type="button" onClick={onReset} className="mt-4 text-sm font-medium underline-offset-4 hover:underline">
        Show everything
      </button>
    </div>
  );
}

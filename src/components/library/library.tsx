"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ListIcon, PencilIcon, Share2Icon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { ItemCard, ItemGrid } from "@/components/item-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { groupByDate } from "@/lib/format";
import { getItemStatusLabel, type ItemStatus } from "@/lib/item-status";
import { getItemTypeLabel } from "@/lib/item-types";
import {
  askLibrary,
  bulkUpdate,
  createCollection,
  createItem,
  deleteCollection,
  fetchItems,
  patchItem,
  renameCollection,
} from "@/lib/items/api-client";
import type { BulkAction, Collection, Item, ItemFilters, TypeCounts } from "@/lib/items/types";
import { AiAnswer } from "./ai-answer";
import { CaptureBar } from "./capture-bar";
import { EmptyLibrary, NoResults } from "./empty-state";
import { LAYOUT_COOKIE, type Layout } from "@/lib/layout";
import { FilterBar, type Filter } from "./filter-bar";
import { ItemRow, PendingRow, RowSkeleton } from "./item-row";
import { ItemSheet } from "./item-sheet";
import { DeleteListDialog, ListNameDialog } from "./list-dialogs";
import { SelectionBar } from "./selection-bar";
import { ShareListDialog } from "./share-list-dialog";

// The map library only works in the browser, so it's loaded there on demand.
const MapView = dynamic(() => import("./map-view"), {
  ssr: false,
  loading: () => <Skeleton className="mt-4 h-[65vh] min-h-96 w-full rounded-xl" />,
});

const UNDO_MS = 6000;
const HIGHLIGHT_MS = 2500;
/** Remembered in a cookie so the page opens in the same layout next time, with no flicker. */
function rememberLayout(layout: Layout) {
  document.cookie = `${LAYOUT_COOKIE}=${layout}; path=/; max-age=31536000; samesite=lax`;
}

/** Everything that decides which items are shown. */
interface View {
  query: string;
  filter: Filter;
  status: ItemStatus | null;
  collection: string | null;
}

const DEFAULT_VIEW: View = { query: "", filter: "all", status: null, collection: null };

function toFilters(view: View): ItemFilters {
  const { filter } = view;
  return {
    q: view.query.trim() || undefined,
    type: filter !== "all" && filter !== "favorites" ? filter : undefined,
    favorite: filter === "favorites" || undefined,
    status: view.status ?? undefined,
    collection: view.collection ?? undefined,
  };
}

const viewKey = (v: View) => JSON.stringify([v.query.trim(), v.filter, v.status, v.collection]);

interface Pending {
  id: string;
  text: string;
}

/** An AI search answer, tied to the exact search and filters it was asked with. */
interface AiState {
  key: string;
  status: "asking" | "done" | "error";
  answer?: string;
  items: Item[];
}

type ListDialog = { mode: "new"; addSelected?: boolean } | { mode: "rename"; collection: Collection } | null;

interface LibraryProps {
  initialItems: Item[];
  initialCounts: TypeCounts;
  initialCollections: Collection[];
  initialLayout: Layout;
  aiEnabled: boolean;
}

export function Library({ initialItems, initialCounts, initialCollections, initialLayout, aiEnabled }: LibraryProps) {
  const [items, setItems] = useState(initialItems);
  const [counts, setCounts] = useState(initialCounts);
  const [collections, setCollections] = useState(initialCollections);
  const [view, setView] = useState<View>(DEFAULT_VIEW);
  const [layout, setLayout] = useState<Layout>(initialLayout);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [selected, setSelected] = useState<Item | null>(null);
  const [ai, setAi] = useState<AiState | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [listDialog, setListDialog] = useState<ListDialog>(null);
  const [deletingList, setDeletingList] = useState<Collection | null>(null);
  const [sharingListId, setSharingListId] = useState<string | null>(null);
  const askRef = useRef<AbortController | null>(null);
  const pendingDeletes = useRef(new Map<string, { ids: string[]; timer: ReturnType<typeof setTimeout> }>());

  const updateView = (changes: Partial<View>) => {
    setView((v) => ({ ...v, ...changes }));
    setSelectedIds(new Set());
  };

  function changeLayout(next: Layout) {
    setLayout(next);
    if (next === "map") exitSelection();
    rememberLayout(next);
  }

  // Always refresh using the latest view, and ignore out-of-date responses.
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  const requestRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    try {
      const data = await fetchItems(toFilters(viewRef.current), controller.signal);
      setItems(data.items);
      setCounts(data.counts);
      setCollections(data.collections);
    } catch (error) {
      if (!controller.signal.aborted) toast.error("Couldn't load your library");
      console.error(error);
    } finally {
      if (requestRef.current === controller) setLoading(false);
    }
  }, []);

  // Re-query when the view changes (debounced while typing).
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(refresh, view.query ? 180 : 0);
    return () => clearTimeout(timer);
  }, [view, refresh]);

  // --- Saving ---

  async function handleSave(input: string): Promise<boolean> {
    const pendingId = crypto.randomUUID();
    setPending((p) => [{ id: pendingId, text: input }, ...p]);
    try {
      const { item, duplicate } = await createItem(input);
      await refresh();
      setHighlightId(item.id);
      setTimeout(() => setHighlightId((id) => (id === item.id ? null : id)), HIGHLIGHT_MS);
      const open = { label: "View", onClick: () => setSelected(item) };
      if (duplicate) {
        toast("Already in your library", { description: item.title, action: open });
      } else {
        toast.success(`Saved to ${getItemTypeLabel(item.type)}`, { description: item.title, action: open });
      }
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save that");
      return false;
    } finally {
      setPending((p) => p.filter((x) => x.id !== pendingId));
    }
  }

  // --- AI search ---

  async function askAi() {
    const key = viewKey(view);
    if (ai?.key === key && ai.status !== "error") return;
    askRef.current?.abort();
    const controller = new AbortController();
    askRef.current = controller;
    setAi({ key, status: "asking", items: [] });
    try {
      const { type, favorite } = toFilters(view);
      const result = await askLibrary(view.query.trim(), { type, favorite }, controller.signal);
      setAi({ key, status: "done", answer: result.answer, items: result.items });
    } catch (error) {
      if (controller.signal.aborted) return;
      setAi({ key, status: "error", answer: error instanceof Error ? error.message : "AI search failed", items: [] });
    }
  }

  // --- Editing ---

  const updateEverywhere = (fn: (list: Item[]) => Item[]) => {
    setItems(fn);
    setAi((a) => (a ? { ...a, items: fn(a.items) } : a));
  };

  function handleUpdated(item: Item) {
    updateEverywhere((list) => list.map((i) => (i.id === item.id ? item : i)));
    setSelected((s) => (s?.id === item.id ? item : s));
    refresh();
  }

  async function toggleFavorite(item: Item) {
    const favorite = !item.favorite;
    updateEverywhere((list) => list.map((i) => (i.id === item.id ? { ...i, favorite } : i)));
    try {
      handleUpdated(await patchItem(item.id, { favorite }));
    } catch {
      updateEverywhere((list) => list.map((i) => (i.id === item.id ? { ...i, favorite: !favorite } : i)));
      toast.error("Couldn't update favorite");
    }
  }

  // --- Deleting, with a few seconds to undo ---

  const setHidden = (ids: string[], hidden: boolean) =>
    setHiddenIds((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (hidden) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const commitDelete = useCallback(
    async (batchId: string, keepalive = false) => {
      const batch = pendingDeletes.current.get(batchId);
      if (!batch) return;
      pendingDeletes.current.delete(batchId);
      try {
        await bulkUpdate({ action: "delete", ids: batch.ids }, { keepalive });
        if (!keepalive) refresh();
      } catch {
        setHidden(batch.ids, false);
        toast.error("Couldn't delete");
      }
    },
    [refresh],
  );

  function requestDelete(itemsToDelete: Item[]) {
    if (itemsToDelete.length === 0) return;
    const ids = itemsToDelete.map((i) => i.id);
    const batchId = crypto.randomUUID();
    setSelected(null);
    setHidden(ids, true);
    pendingDeletes.current.set(batchId, { ids, timer: setTimeout(() => commitDelete(batchId), UNDO_MS) });
    toast(ids.length === 1 ? "Item deleted" : `${ids.length} items deleted`, {
      description: ids.length === 1 ? itemsToDelete[0].title : undefined,
      duration: UNDO_MS,
      action: {
        label: "Undo",
        onClick: () => {
          clearTimeout(pendingDeletes.current.get(batchId)?.timer);
          pendingDeletes.current.delete(batchId);
          setHidden(ids, false);
        },
      },
    });
  }

  // If the page is closed during the undo window, finish the deletions anyway.
  useEffect(() => {
    const flush = () => {
      for (const [batchId, { timer }] of pendingDeletes.current) {
        clearTimeout(timer);
        commitDelete(batchId, true);
      }
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [commitDelete]);

  // --- Selecting several items ---

  function exitSelection() {
    setSelecting(false);
    setSelectedIds(new Set());
  }

  function toggleSelected(item: Item) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  }

  async function runBulk(action: BulkAction, message: string) {
    try {
      await bulkUpdate(action);
      toast.success(message);
      exitSelection();
      refresh();
    } catch {
      toast.error("Couldn't update the selected items");
    }
  }

  const selectedList = () => [...selectedIds];
  const itemsWord = (n: number) => `${n} item${n === 1 ? "" : "s"}`;

  // --- Lists ---

  async function handleCreateCollection(name: string): Promise<Collection | null> {
    try {
      const collection = await createCollection(name);
      setCollections((list) => [...list, collection].sort((a, b) => a.name.localeCompare(b.name)));
      return collection;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create the list");
      return null;
    }
  }

  async function submitListDialog(name: string) {
    const dialog = listDialog;
    setListDialog(null);
    if (dialog?.mode === "new") {
      const collection = await handleCreateCollection(name);
      if (!collection) return;
      if (dialog.addSelected) {
        const ids = selectedList();
        await runBulk({ action: "addToCollection", ids, collectionId: collection.id }, `Added ${itemsWord(ids.length)} to “${collection.name}”`);
      } else {
        toast.success(`Created “${collection.name}”`, { description: "Add items from their detail panel, or select several." });
        updateView({ collection: collection.id });
      }
    } else if (dialog?.mode === "rename") {
      try {
        await renameCollection(dialog.collection.id, name);
        refresh();
      } catch {
        toast.error("Couldn't rename the list");
      }
    }
  }

  async function confirmDeleteList() {
    const list = deletingList;
    setDeletingList(null);
    if (!list) return;
    try {
      await deleteCollection(list.id);
      updateView({ collection: null });
      toast.success(`Deleted “${list.name}”`);
    } catch {
      toast.error("Couldn't delete the list");
    }
  }

  // --- Rendering ---

  const activeCollection = collections.find((c) => c.id === view.collection) ?? null;
  const sharingList = collections.find((c) => c.id === sharingListId) ?? null;
  const isFiltered = viewKey(view) !== viewKey(DEFAULT_VIEW);
  const libraryEmpty = counts.all === 0 && pending.length === 0;
  const showSkeleton = loading && items.length === 0 && !libraryEmpty;
  // The AI answer is shown only while the search box still says what was asked.
  const activeAi = ai && ai.key === viewKey(view) ? ai : null;
  const visibleItems = (activeAi ? activeAi.items : items).filter((i) => !hiddenIds.has(i.id));
  // Search results are ordered by relevance, so only group by date when browsing.
  const groups = view.query.trim() || activeAi ? [{ label: "", items: visibleItems }] : groupByDate(visibleItems);
  const allSelected = visibleItems.length > 0 && visibleItems.every((i) => selectedIds.has(i.id));

  const openOrSelect = (item: Item) => (selecting ? toggleSelected(item) : setSelected(item));

  return (
    <>
      <section aria-label="Save something">
        <CaptureBar onSave={handleSave} />
      </section>

      <section aria-label="Your library" className={selecting ? "mt-7 pb-24" : "mt-7"}>
        {!libraryEmpty && (
          <FilterBar
            query={view.query}
            onQueryChange={(query) => updateView({ query })}
            filter={view.filter}
            onFilterChange={(filter) => updateView({ filter })}
            counts={counts}
            loading={loading && !activeAi}
            onAsk={aiEnabled ? askAi : undefined}
            status={view.status}
            onStatusChange={(status) => updateView({ status })}
            collections={collections}
            collection={view.collection}
            onCollectionChange={(collection) => updateView({ collection })}
            onNewCollection={() => setListDialog({ mode: "new" })}
            layout={layout}
            onLayoutChange={changeLayout}
            onSelect={() => (selecting ? exitSelection() : setSelecting(true))}
          />
        )}

        {activeCollection && (
          <div className="mt-3 flex items-center gap-1 rounded-lg border bg-card py-1.5 pr-1.5 pl-4">
            <ListIcon className="mr-1 size-4 shrink-0 text-muted-foreground" />
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="font-medium">{activeCollection.name}</span>
              <span className="text-muted-foreground"> · {itemsWord(activeCollection.count)}</span>
              {activeCollection.shareToken && <span className="ml-2 text-xs text-sky-700 dark:text-sky-300">Shared</span>}
            </p>
            <Button variant="ghost" size="icon-sm" aria-label="Share list" title="Share list" onClick={() => setSharingListId(activeCollection.id)}>
              <Share2Icon className="size-3.5" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Rename list" title="Rename list" onClick={() => setListDialog({ mode: "rename", collection: activeCollection })}>
              <PencilIcon className="size-3.5" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Delete list" title="Delete list" onClick={() => setDeletingList(activeCollection)}>
              <Trash2Icon className="size-3.5" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Show all items" title="Show all items" onClick={() => updateView({ collection: null })}>
              <XIcon className="size-3.5" />
            </Button>
          </div>
        )}

        {activeAi && (
          <AiAnswer
            status={activeAi.status}
            answer={activeAi.answer}
            count={activeAi.items.length}
            onRetry={askAi}
            onDismiss={() => setAi(null)}
          />
        )}

        {!isFiltered && pending.length > 0 && layout !== "map" && (
          <ul className="mt-4 -mx-3 sm:-mx-4">
            {pending.map((p) => (
              <PendingRow key={p.id} text={p.text} />
            ))}
          </ul>
        )}

        {layout === "map" ? (
          !libraryEmpty && <MapView items={visibleItems} onOpen={setSelected} />
        ) : showSkeleton || activeAi?.status === "asking" ? (
          <ul className="mt-4 -mx-3 sm:-mx-4">
            {Array.from({ length: 3 }, (_, i) => (
              <RowSkeleton key={i} />
            ))}
          </ul>
        ) : (
          groups.map((group) => (
            <div key={group.label || "results"} className="mt-4">
              {group.label && (
                <h2 className="mt-6 mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{group.label}</h2>
              )}
              {layout === "gallery" ? (
                <ItemGrid>
                  {group.items.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      onOpen={openOrSelect}
                      selecting={selecting}
                      selected={selectedIds.has(item.id)}
                      highlight={highlightId === item.id}
                    />
                  ))}
                </ItemGrid>
              ) : (
                <ul className="-mx-3 sm:-mx-4">
                  {group.items.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      onOpen={openOrSelect}
                      onToggleFavorite={toggleFavorite}
                      selecting={selecting}
                      selected={selectedIds.has(item.id)}
                      highlight={highlightId === item.id}
                    />
                  ))}
                </ul>
              )}
            </div>
          ))
        )}

        {libraryEmpty && <EmptyLibrary />}
        {!libraryEmpty && layout !== "map" && !activeAi && !loading && visibleItems.length === 0 && pending.length === 0 && (
          <NoResults
            query={view.query.trim()}
            favorites={view.filter === "favorites"}
            listName={activeCollection?.name}
            onReset={() => setView(DEFAULT_VIEW)}
          />
        )}
      </section>

      {selecting && (
        <SelectionBar
          count={selectedIds.size}
          allSelected={allSelected}
          collections={collections}
          activeCollection={activeCollection}
          onToggleAll={() => setSelectedIds(allSelected ? new Set() : new Set(visibleItems.map((i) => i.id)))}
          onStatus={(status) => {
            const ids = selectedList();
            runBulk({ action: "status", ids, status }, status ? `Marked ${itemsWord(ids.length)} “${getItemStatusLabel(status)}”` : "Status cleared");
          }}
          onFavorite={() => {
            const ids = selectedList();
            runBulk({ action: "favorite", ids, favorite: true }, `Added ${itemsWord(ids.length)} to favorites`);
          }}
          onAddToList={(collectionId) => {
            const ids = selectedList();
            const name = collections.find((c) => c.id === collectionId)?.name ?? "list";
            runBulk({ action: "addToCollection", ids, collectionId }, `Added ${itemsWord(ids.length)} to “${name}”`);
          }}
          onNewList={() => setListDialog({ mode: "new", addSelected: true })}
          onRemoveFromList={() => {
            if (!activeCollection) return;
            const ids = selectedList();
            runBulk({ action: "removeFromCollection", ids, collectionId: activeCollection.id }, `Removed ${itemsWord(ids.length)} from “${activeCollection.name}”`);
          }}
          onDelete={() => {
            requestDelete(visibleItems.filter((i) => selectedIds.has(i.id)));
            exitSelection();
          }}
          onDone={exitSelection}
        />
      )}

      <ItemSheet
        item={selected}
        collections={collections}
        onClose={() => setSelected(null)}
        onUpdated={handleUpdated}
        onDelete={(item) => requestDelete([item])}
        onCreateCollection={handleCreateCollection}
      />
      <ListNameDialog
        open={listDialog !== null}
        title={listDialog?.mode === "rename" ? "Rename list" : "New list"}
        initialName={listDialog?.mode === "rename" ? listDialog.collection.name : ""}
        submitLabel={listDialog?.mode === "rename" ? "Rename" : "Create list"}
        onSubmit={submitListDialog}
        onClose={() => setListDialog(null)}
      />
      <DeleteListDialog name={deletingList?.name ?? null} onConfirm={confirmDeleteList} onClose={() => setDeletingList(null)} />
      <ShareListDialog collection={sharingList} onClose={() => setSharingListId(null)} onChanged={refresh} />
    </>
  );
}

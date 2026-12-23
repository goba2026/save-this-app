"use client";

import { useState } from "react";
import {
  ChevronDownIcon,
  CopyIcon,
  ExternalLinkIcon,
  LoaderCircleIcon,
  MapPinIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RefreshCwIcon,
  Share2Icon,
  SparklesIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { ItemIcon } from "@/components/item-icon";
import { RemoteImage } from "@/components/remote-image";
import { STATUS_STYLES } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { formatFullDate, humanizeKey } from "@/lib/format";
import { mapsLink } from "@/lib/items/location";
import { ITEM_STATUSES, type ItemStatus } from "@/lib/item-status";
import { ITEM_TYPES, type ItemType } from "@/lib/item-types";
import { patchItem, refreshItemDetails } from "@/lib/items/api-client";
import type { Collection, Item } from "@/lib/items/types";
import { cn } from "@/lib/utils";
import { TagInput } from "./tag-input";

// Shown in their own way (e.g. "Open in Maps"), so not listed as raw details.
const HIDDEN_DETAILS = new Set(["siteName", "latitude", "longitude", "mapProvider"]);

interface ItemSheetProps {
  item: Item | null;
  collections: Collection[];
  onClose: () => void;
  onUpdated: (item: Item) => void;
  onDelete: (item: Item) => void;
  onCreateCollection: (name: string) => Promise<Collection | null>;
}

export function ItemSheet({ item, onClose, ...props }: ItemSheetProps) {
  return (
    <Sheet open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent aria-describedby={undefined}>
        {/* Keyed by id so the form resets when a different item is opened. */}
        {item && <ItemEditor key={item.id} item={item} onClose={onClose} {...props} />}
      </SheetContent>
    </Sheet>
  );
}

function ItemEditor({
  item,
  collections,
  onUpdated,
  onDelete,
  onClose,
  onCreateCollection,
}: Omit<ItemSheetProps, "item"> & { item: Item }) {
  const [title, setTitle] = useState(item.title);
  const [summary, setSummary] = useState(item.summary ?? "");
  const [notes, setNotes] = useState(item.notes ?? "");
  const [tags, setTags] = useState(item.tags);
  const [type, setType] = useState<ItemType>(item.type);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const dirty =
    title.trim() !== item.title ||
    summary.trim() !== (item.summary ?? "") ||
    notes.trim() !== (item.notes ?? "") ||
    type !== item.type ||
    tags.join("\n") !== item.tags.join("\n");

  const details = Object.entries(item.metadata).filter(
    ([key, value]) => !HIDDEN_DETAILS.has(key) && (typeof value === "string" || typeof value === "number"),
  );
  const mapsUrl = mapsLink(item);
  const shareUrl = item.url ?? mapsUrl;

  async function share() {
    if (!shareUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: item.title, url: shareUrl });
      } catch {
        // The person closed the share sheet.
      }
    } else {
      await copyLink();
    }
  }

  async function copyLink() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    toast.success("Link copied");
  }

  async function update(changes: Parameters<typeof patchItem>[1], errorMessage: string) {
    try {
      onUpdated(await patchItem(item.id, changes));
    } catch {
      toast.error(errorMessage);
    }
  }

  async function save() {
    if (!dirty || saving) return;
    if (!title.trim()) return toast.error("Title can't be empty");
    setSaving(true);
    try {
      const updated = await patchItem(item.id, {
        title: title.trim(),
        summary: summary.trim() || null,
        notes: notes.trim() || null,
        tags,
        type,
      });
      onUpdated(updated);
      toast.success("Changes saved");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save changes");
    } finally {
      setSaving(false);
    }
  }

  async function refresh() {
    setRefreshing(true);
    try {
      const updated = await refreshItemDetails(item.id);
      onUpdated(updated);
      setTitle(updated.title);
      setSummary(updated.summary ?? "");
      setTags(updated.tags);
      setType(updated.type);
      setImageFailed(false);
      toast.success("Details refreshed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't refresh details");
    } finally {
      setRefreshing(false);
    }
  }

  function toggleCollection(id: string) {
    const next = item.collectionIds.includes(id)
      ? item.collectionIds.filter((c) => c !== id)
      : [...item.collectionIds, id];
    update({ collectionIds: next }, "Couldn't update lists");
  }

  async function addToNewCollection(name: string) {
    const collection = await onCreateCollection(name);
    if (collection) await update({ collectionIds: [...item.collectionIds, collection.id] }, "Couldn't update lists");
  }

  return (
    <div
      className="flex h-full flex-col"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
      }}
    >
      <header className="flex items-center gap-2 border-b px-5 py-3 pr-14">
        <ItemIcon item={item} className="size-8" />
        <SheetDescription className="ml-1 min-w-0 flex-1 truncate text-sm text-muted-foreground">
          {item.domain ?? "Note"}
        </SheetDescription>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => update({ favorite: !item.favorite }, "Couldn't update favorite")}
          aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={item.favorite}
          className={cn(item.favorite && "text-star hover:text-star")}
        >
          <StarIcon className={cn(item.favorite && "fill-current")} />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="More actions" disabled={refreshing}>
              {refreshing ? <LoaderCircleIcon className="animate-spin" /> : <MoreHorizontalIcon />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {shareUrl && (
              <>
                <DropdownMenuItem onSelect={share}>
                  <Share2Icon />
                  Share…
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={copyLink}>
                  <CopyIcon />
                  Copy link
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onSelect={refresh}>
              <RefreshCwIcon />
              {item.kind === "link" ? "Refresh details from page" : "Re-organize note"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onDelete(item)} className="text-destructive [&_svg]:text-destructive">
              <Trash2Icon />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {item.url && (
          <Button variant="outline" size="sm" asChild className="ml-1">
            <a href={item.url} target="_blank" rel="noopener noreferrer">
              Open
              <ExternalLinkIcon className="size-3.5" />
            </a>
          </Button>
        )}
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-6">
        {item.imageUrl && !imageFailed && (
          <div className="-mt-1 aspect-[1.91/1] overflow-hidden rounded-xl border bg-muted">
            <RemoteImage src={item.imageUrl} className="size-full object-cover" onFail={() => setImageFailed(true)} />
          </div>
        )}

        <div>
          <SheetTitle className="sr-only">{item.title}</SheetTitle>
          <textarea
            value={title}
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
            rows={1}
            aria-label="Title"
            className="field-sizing-content -mx-2 block w-[calc(100%+1rem)] resize-none rounded-md bg-transparent px-2 py-1 text-xl leading-snug font-semibold tracking-[-0.015em] outline-none hover:bg-accent/60 focus:bg-accent/60"
          />
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <MapPinIcon className="size-3.5" />
              Open in Maps
            </a>
          )}
        </div>

        <Field label="Status">
          <StatusPicker
            value={item.status}
            onChange={(status) => update({ status }, "Couldn't update status")}
          />
        </Field>

        <Field label="Your notes" htmlFor="item-notes">
          <Textarea
            id="item-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Who recommended it, what to order, why you saved it…"
            className="min-h-20 leading-relaxed"
          />
        </Field>

        <Field label="Summary" htmlFor="item-summary">
          <Textarea
            id="item-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Add a short summary…"
            className="min-h-16 leading-relaxed"
          />
        </Field>

        <Field label="Tags" htmlFor="item-tags">
          <TagInput id="item-tags" value={tags} onChange={setTags} />
        </Field>

        <Field label="Lists">
          <CollectionPicker
            collections={collections}
            selected={item.collectionIds}
            onToggle={toggleCollection}
            onCreate={addToNewCollection}
          />
        </Field>

        <Field label="Type" htmlFor="item-type">
          <div className="relative">
            <select
              id="item-type"
              value={type}
              onChange={(e) => setType(e.target.value as ItemType)}
              className="h-9 w-full appearance-none rounded-md border border-input bg-card pr-9 pl-3 text-base outline-none sm:text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
            >
              {ITEM_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
          </div>
        </Field>

        {item.kind === "note" && item.originalText && item.originalText !== title.trim() && (
          <Field label="Original note">
            <p className="rounded-md bg-muted/60 px-3 py-2.5 text-sm leading-relaxed whitespace-pre-wrap">
              {item.originalText}
            </p>
          </Field>
        )}

        {(details.length > 0 || item.url) && (
          <Field label="Details">
            <dl className="divide-y rounded-md border text-sm">
              {details.map(([key, value]) => (
                <div key={key} className="flex gap-4 px-3 py-2">
                  <dt className="w-28 shrink-0 text-muted-foreground">{humanizeKey(key)}</dt>
                  <dd className="min-w-0 break-words">{String(value)}</dd>
                </div>
              ))}
              {item.url && (
                <div className="flex gap-4 px-3 py-2">
                  <dt className="w-28 shrink-0 text-muted-foreground">Link</dt>
                  <dd className="min-w-0 truncate">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                      {item.url}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </Field>
        )}

        <p className="flex items-center gap-1.5 text-xs text-muted-foreground" suppressHydrationWarning>
          Saved {formatFullDate(item.createdAt)}
          {item.enrichedBy === "ai" && (
            <>
              <span aria-hidden>·</span>
              <SparklesIcon className="size-3" /> Organized by AI
            </>
          )}
        </p>
      </div>

      <footer className="flex items-center justify-end gap-2 border-t px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <Button variant="ghost" size="sm" onClick={onClose}>
          {dirty ? "Cancel" : "Close"}
        </Button>
        <Button size="sm" onClick={save} disabled={!dirty || saving}>
          {saving && <LoaderCircleIcon className="animate-spin" />}
          Save changes
        </Button>
      </footer>
    </div>
  );
}

function StatusPicker({ value, onChange }: { value: ItemStatus | null; onChange: (s: ItemStatus | null) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Status">
      {ITEM_STATUSES.map((s) => {
        const active = value === s.id;
        const { icon: Icon, className: tone } = STATUS_STYLES[s.id];
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={active}
            // Tapping the active status clears it.
            onClick={() => onChange(active ? null : s.id)}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 rounded-md border text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
              active ? cn(tone, "border-transparent") : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" strokeWidth={2.25} />
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

function CollectionPicker({
  collections,
  selected,
  onToggle,
  onCreate,
}: {
  collections: Collection[];
  selected: string[];
  onToggle: (id: string) => void;
  onCreate: (name: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  async function submit() {
    const trimmed = name.trim();
    setAdding(false);
    setName("");
    if (trimmed) await onCreate(trimmed);
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {collections.map((c) => {
        const active = selected.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(c.id)}
            className={cn(
              "h-8 rounded-full border px-3 text-[13px] font-medium transition-colors",
              active
                ? "border-foreground bg-foreground text-background"
                : "bg-card text-muted-foreground hover:border-ring/50 hover:text-foreground",
            )}
          >
            {c.name}
          </button>
        );
      })}
      {adding ? (
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") {
              e.stopPropagation();
              setAdding(false);
            }
          }}
          onBlur={submit}
          maxLength={60}
          placeholder="List name"
          aria-label="New list name"
          className="h-8 w-36 rounded-full border border-input bg-card px-3 text-base outline-none focus:border-ring sm:text-[13px]"
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex h-8 items-center gap-1 rounded-full border border-dashed px-3 text-[13px] text-muted-foreground transition-colors hover:border-ring/50 hover:text-foreground"
        >
          <PlusIcon className="size-3.5" />
          New list
        </button>
      )}
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

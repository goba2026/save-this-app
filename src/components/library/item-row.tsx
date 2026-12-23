"use client";

import { CheckIcon, LoaderCircleIcon, NotebookPenIcon, StarIcon } from "lucide-react";
import { InlineFavicon, ItemMedia } from "@/components/item-icon";
import { StatusBadge } from "@/components/status-badge";
import { TypeIcon } from "@/components/type-icon";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelativeDate } from "@/lib/format";
import { getItemTypeLabel } from "@/lib/item-types";
import type { Item } from "@/lib/items/types";
import { cn } from "@/lib/utils";

interface ItemRowProps {
  item: Item;
  onOpen: (item: Item) => void;
  onToggleFavorite: (item: Item) => void;
  /** In selection mode, clicking toggles selection instead of opening. */
  selecting?: boolean;
  selected?: boolean;
  /** Briefly highlights a just-saved item. */
  highlight?: boolean;
}

export function ItemRow({ item, onOpen, onToggleFavorite, selecting, selected, highlight }: ItemRowProps) {
  return (
    <li
      className={cn(
        "group relative flex gap-3.5 rounded-xl px-3 py-3.5 transition-colors duration-700 animate-in fade-in-0 hover:bg-accent/70 sm:px-4",
        selected && "bg-accent hover:bg-accent",
        highlight && "bg-sky-500/10",
      )}
    >
      {/* The whole row is clickable; this button covers it for mouse, keyboard and screen readers. */}
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="absolute inset-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        aria-label={selecting ? `${selected ? "Deselect" : "Select"} ${item.title}` : `Open ${item.title}`}
        aria-pressed={selecting ? selected : undefined}
      />
      <ItemMedia item={item} className="size-14 sm:size-16" />

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <h3 className="min-w-0 flex-1 truncate text-[15px] font-medium tracking-[-0.01em]">{item.title}</h3>
          <time dateTime={item.createdAt} className="shrink-0 text-xs text-muted-foreground tabular-nums" suppressHydrationWarning>
            {formatRelativeDate(item.createdAt)}
          </time>
        </div>

        {(item.summary || (item.kind === "note" && item.originalText !== item.title)) && (
          <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {item.summary ?? item.originalText}
          </p>
        )}

        <div className="mt-2 flex min-w-0 items-center gap-x-2 gap-y-1 overflow-hidden text-xs text-muted-foreground">
          {item.status && <StatusBadge status={item.status} />}
          <span className="flex shrink-0 items-center gap-1">
            <TypeIcon type={item.type} className="size-3.5" />
            {getItemTypeLabel(item.type)}
          </span>
          {item.domain && (
            <>
              <span aria-hidden className="text-border">•</span>
              <span className="flex max-w-40 shrink-0 items-center gap-1.5 truncate">
                <InlineFavicon src={item.faviconUrl} />
                <span className="truncate">{item.domain}</span>
              </span>
            </>
          )}
          {item.notes && (
            <span className="flex shrink-0 items-center" title="Has your notes">
              <NotebookPenIcon className="size-3.5" aria-label="Has your notes" />
            </span>
          )}
          {item.tags.length > 0 && (
            <>
              <span aria-hidden className="text-border">•</span>
              {/* Tags that don't fit wrap onto a hidden second line instead of being cut off. */}
              <span className="flex h-5 min-w-0 flex-wrap gap-1 overflow-hidden">
                {item.tags.slice(0, 4).map((tag) => (
                  <span key={tag} className="h-5 shrink-0 rounded-md bg-muted px-1.5 text-[11px] leading-5 font-medium text-muted-foreground">
                    {tag}
                  </span>
                ))}
              </span>
            </>
          )}
        </div>
      </div>

      {selecting ? (
        <span
          aria-hidden
          className={cn(
            "flex size-5 shrink-0 items-center justify-center self-center rounded-full border-2 transition-colors",
            selected ? "border-foreground bg-foreground text-background" : "border-border",
          )}
        >
          {selected && <CheckIcon className="size-3" strokeWidth={3} />}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => onToggleFavorite(item)}
          aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={item.favorite}
          className={cn(
            "relative z-10 -mr-1 flex size-8 shrink-0 items-center justify-center self-center rounded-md transition-all outline-none hover:bg-background focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/40",
            item.favorite ? "text-star" : "text-muted-foreground opacity-100 sm:opacity-0 sm:group-hover:opacity-100",
          )}
        >
          <StarIcon className={cn("size-4", item.favorite && "fill-current")} strokeWidth={1.75} />
        </button>
      )}
    </li>
  );
}

export function PendingRow({ text }: { text: string }) {
  return (
    <li className="flex gap-3.5 rounded-xl px-3 py-3.5 sm:px-4" aria-live="polite">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-card sm:size-16">
        <LoaderCircleIcon className="size-4 animate-spin text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
        <p className="truncate text-[15px] text-muted-foreground">{text}</p>
        <p className="text-xs text-muted-foreground/80">Saving and organizing…</p>
      </div>
    </li>
  );
}

export function RowSkeleton() {
  return (
    <li className="flex gap-3.5 px-3 py-3.5 sm:px-4">
      <Skeleton className="size-14 rounded-xl sm:size-16" />
      <div className="flex-1 space-y-2.5 pt-1">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </li>
  );
}

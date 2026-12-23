"use client";

import { ListPlusIcon, ListXIcon, StarIcon, Trash2Icon, XIcon } from "lucide-react";
import { STATUS_STYLES } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ITEM_STATUSES, type ItemStatus } from "@/lib/item-status";
import type { Collection } from "@/lib/items/types";

interface SelectionBarProps {
  count: number;
  allSelected: boolean;
  collections: Collection[];
  /** The list being viewed, if any — offers "Remove from this list". */
  activeCollection: Collection | null;
  onToggleAll: () => void;
  onStatus: (status: ItemStatus | null) => void;
  onFavorite: () => void;
  onAddToList: (collectionId: string) => void;
  onNewList: () => void;
  onRemoveFromList: () => void;
  onDelete: () => void;
  onDone: () => void;
}

/** Floating actions for the selected items. */
export function SelectionBar(props: SelectionBarProps) {
  const { count } = props;
  const disabled = count === 0;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),12px)] animate-in slide-in-from-bottom-4 fade-in-0">
      <div className="flex w-full max-w-xl items-center gap-1 rounded-2xl border bg-popover p-1.5 shadow-xl">
        <Button variant="ghost" size="icon-sm" onClick={props.onDone} aria-label="Done selecting">
          <XIcon />
        </Button>
        <button type="button" onClick={props.onToggleAll} className="min-w-0 flex-1 truncate px-1 text-left text-sm">
          <span className="font-medium tabular-nums">{count} selected</span>
          <span className="ml-2 text-muted-foreground underline-offset-4 hover:underline">
            <span className="sm:hidden">{props.allSelected ? "None" : "All"}</span>
            <span className="hidden sm:inline">{props.allSelected ? "Select none" : "Select all"}</span>
          </span>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" disabled={disabled}>
              Status
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top">
            {ITEM_STATUSES.map((s) => {
              const Icon = STATUS_STYLES[s.id].icon;
              return (
                <DropdownMenuItem key={s.id} onSelect={() => props.onStatus(s.id)}>
                  <Icon />
                  {s.label}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => props.onStatus(null)}>
              <XIcon />
              Clear status
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" disabled={disabled} aria-label="Add to list">
              <ListPlusIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-56">
            <DropdownMenuLabel>Add to list</DropdownMenuLabel>
            {props.collections.map((c) => (
              <DropdownMenuItem key={c.id} onSelect={() => props.onAddToList(c.id)}>
                <span className="truncate">{c.name}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onSelect={props.onNewList}>
              <ListPlusIcon />
              New list…
            </DropdownMenuItem>
            {props.activeCollection && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={props.onRemoveFromList}>
                  <ListXIcon />
                  Remove from “{props.activeCollection.name}”
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button variant="ghost" size="icon-sm" disabled={disabled} onClick={props.onFavorite} aria-label="Add to favorites">
          <StarIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={disabled}
          onClick={props.onDelete}
          aria-label="Delete selected"
          className="text-destructive hover:text-destructive"
        >
          <Trash2Icon />
        </Button>
      </div>
    </div>
  );
}

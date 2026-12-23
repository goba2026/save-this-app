"use client";

import { useEffect, useRef } from "react";
import {
  CheckIcon,
  CheckSquareIcon,
  ChevronDownIcon,
  LayoutGridIcon,
  ListIcon,
  LoaderCircleIcon,
  MapIcon,
  PlusIcon,
  RowsIcon,
  SearchIcon,
  SparklesIcon,
  StarIcon,
  XIcon,
} from "lucide-react";
import { STATUS_STYLES } from "@/components/status-badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { ITEM_STATUSES, type ItemStatus } from "@/lib/item-status";
import { ITEM_TYPES, type ItemType } from "@/lib/item-types";
import type { Collection, TypeCounts } from "@/lib/items/types";
import type { Layout } from "@/lib/layout";
import { cn } from "@/lib/utils";

export type Filter = "all" | "favorites" | ItemType;

interface FilterBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  filter: Filter;
  onFilterChange: (f: Filter) => void;
  counts: TypeCounts;
  loading: boolean;
  /** Set when AI search is available: pressing Enter asks the AI. */
  onAsk?: () => void;
  status: ItemStatus | null;
  onStatusChange: (s: ItemStatus | null) => void;
  collections: Collection[];
  collection: string | null;
  onCollectionChange: (id: string | null) => void;
  onNewCollection: () => void;
  layout: Layout;
  onLayoutChange: (layout: Layout) => void;
  onSelect: () => void;
}

export function FilterBar({
  query,
  onQueryChange,
  filter,
  onFilterChange,
  counts,
  loading,
  onAsk,
  status,
  onStatusChange,
  collections,
  collection,
  onCollectionChange,
  onNewCollection,
  layout,
  onLayoutChange,
  onSelect,
}: FilterBarProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Show only the types you actually have, so the bar stays uncluttered.
  const visibleTypes = ITEM_TYPES.filter((t) => (counts[t.id] ?? 0) > 0 || filter === t.id);

  return (
    <div className="sticky top-0 z-30 -mx-4 space-y-3 bg-background/90 px-4 pt-3 pb-2 backdrop-blur-md sm:-mx-6 sm:px-6">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              onQueryChange("");
              e.currentTarget.blur();
            } else if (e.key === "Enter" && onAsk && query.trim()) {
              e.preventDefault();
              onAsk();
            }
          }}
          placeholder={onAsk ? "Search or ask a question…" : "Search your library"}
          aria-label="Search your library"
          className={cn(
            "h-10 w-full rounded-lg border border-transparent bg-muted/70 pl-9 text-base outline-none sm:text-sm transition-colors placeholder:text-muted-foreground hover:bg-muted focus:border-input focus:bg-card [&::-webkit-search-cancel-button]:hidden",
            query && onAsk ? "pr-36" : "pr-10",
          )}
        />
        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
          {loading && <LoaderCircleIcon className="mr-1 size-4 animate-spin text-muted-foreground" />}
          {query && onAsk && (
            <button
              type="button"
              onClick={onAsk}
              className="flex h-7 items-center gap-1.5 rounded-md border bg-card px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <SparklesIcon className="size-3.5" />
              Ask AI
              <Kbd className="hidden h-4 min-w-4 text-[10px] sm:inline-flex">⏎</Kbd>
            </button>
          )}
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              className="rounded p-1.5 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <XIcon className="size-3.5" />
            </button>
          ) : (
            <Kbd className="mr-1 hidden sm:inline-flex">/</Kbd>
          )}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Filter by type"
        className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
      >
        <Pill active={filter === "all"} onClick={() => onFilterChange("all")} count={counts.all}>
          All
        </Pill>
        <Pill active={filter === "favorites"} onClick={() => onFilterChange("favorites")} count={counts.favorites}>
          <StarIcon className={cn("size-3.5", filter === "favorites" ? "fill-current" : "")} strokeWidth={2} />
          Favorites
        </Pill>
        {visibleTypes.length > 0 && <span className="mx-1 my-1.5 w-px shrink-0 bg-border" aria-hidden />}
        {visibleTypes.map((t) => (
          <Pill key={t.id} active={filter === t.id} onClick={() => onFilterChange(t.id)} count={counts[t.id] ?? 0}>
            {t.plural}
          </Pill>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <StatusTabs counts={counts} value={status} onChange={onStatusChange} />
        <div className="flex shrink-0 items-center gap-0.5">
          <ListsMenu
            collections={collections}
            active={collection}
            onSelect={onCollectionChange}
            onNew={onNewCollection}
          />
          {layout !== "map" && (
            <button
              type="button"
              onClick={onSelect}
              className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              title="Select several items"
            >
              <CheckSquareIcon className="size-3.5" />
              <span className="hidden sm:inline">Select</span>
            </button>
          )}
          <LayoutSwitcher value={layout} onChange={onLayoutChange} />
        </div>
      </div>
    </div>
  );
}

const LAYOUTS: { id: Layout; label: string; icon: typeof RowsIcon }[] = [
  { id: "list", label: "List", icon: RowsIcon },
  { id: "gallery", label: "Gallery", icon: LayoutGridIcon },
  { id: "map", label: "Map", icon: MapIcon },
];

function LayoutSwitcher({ value, onChange }: { value: Layout; onChange: (l: Layout) => void }) {
  return (
    <div className="ml-1 flex items-center rounded-lg bg-muted p-0.5" role="radiogroup" aria-label="View">
      {LAYOUTS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          aria-label={label}
          title={label}
          onClick={() => onChange(id)}
          className={cn(
            "flex size-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
            value === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-3.5" />
        </button>
      ))}
    </div>
  );
}

function StatusTabs({
  counts,
  value,
  onChange,
}: {
  counts: TypeCounts;
  value: ItemStatus | null;
  onChange: (s: ItemStatus | null) => void;
}) {
  const used = ITEM_STATUSES.filter((s) => (counts.statuses[s.id] ?? 0) > 0 || value === s.id);
  // Hidden until you've marked something, so new libraries stay simple.
  if (used.length === 0) return <span />;
  return (
    <div className="-mx-1 flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label="Filter by status">
      {used.map((s) => {
        const active = value === s.id;
        const { icon: Icon, className: tone } = STATUS_STYLES[s.id];
        return (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(active ? null : s.id)}
            className={cn(
              "flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
              active ? tone : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" strokeWidth={2.25} />
            {s.label}
            <span className="tabular-nums opacity-60">{counts.statuses[s.id] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}

function ListsMenu({
  collections,
  active,
  onSelect,
  onNew,
}: {
  collections: Collection[];
  active: string | null;
  onSelect: (id: string | null) => void;
  onNew: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 data-[state=open]:bg-accent"
        >
          <ListIcon className="size-3.5" />
          Lists
          <ChevronDownIcon className="size-3.5 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {collections.length > 0 ? (
          <>
            <DropdownMenuLabel>Your lists</DropdownMenuLabel>
            {collections.map((c) => (
              <DropdownMenuItem key={c.id} onSelect={() => onSelect(active === c.id ? null : c.id)}>
                <CheckIcon className={cn(active === c.id ? "opacity-100" : "opacity-0")} />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{c.count}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
          </>
        ) : (
          <p className="px-2.5 py-2 text-xs leading-relaxed text-muted-foreground">
            Group items into lists like &ldquo;Japan trip&rdquo; or &ldquo;Date night&rdquo;.
          </p>
        )}
        <DropdownMenuItem onSelect={onNew}>
          <PlusIcon />
          New list…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Pill({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-muted-foreground hover:border-ring/50 hover:text-foreground",
      )}
    >
      {children}
      <span className={cn("tabular-nums", active ? "text-background/60" : "text-muted-foreground/70")}>{count}</span>
    </button>
  );
}

"use client";

import { useState } from "react";
import { CheckIcon, StarIcon } from "lucide-react";
import { InlineFavicon } from "@/components/item-icon";
import { RemoteImage } from "@/components/remote-image";
import { StatusBadge } from "@/components/status-badge";
import { TypeIcon } from "@/components/type-icon";
import { getItemTypeLabel } from "@/lib/item-types";
import { mapsLink } from "@/lib/items/location";
import type { Item } from "@/lib/items/types";
import { cn } from "@/lib/utils";

interface ItemCardProps {
  item: Item;
  /** Called when the card is clicked. Leave out to link to the original page instead. */
  onOpen?: (item: Item) => void;
  selecting?: boolean;
  selected?: boolean;
  highlight?: boolean;
  /** Hide personal details (status, favorite) — used on shared lists. */
  publicView?: boolean;
}

export function ItemCard({ item, onOpen, selecting, selected, highlight, publicView }: ItemCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const hasImage = item.imageUrl && !imageFailed;
  const href = item.url ?? mapsLink(item);

  const body = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {hasImage ? (
          <RemoteImage
            src={item.imageUrl!}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            onFail={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-muted to-accent text-muted-foreground">
            <TypeIcon type={item.type} className="size-6" />
          </div>
        )}
        {!publicView && item.favorite && !selecting && (
          <span className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-background/85 text-star backdrop-blur">
            <StarIcon className="size-3.5 fill-current" />
          </span>
        )}
        {selecting && (
          <span
            className={cn(
              "absolute top-2 right-2 flex size-6 items-center justify-center rounded-full border-2 backdrop-blur transition-colors",
              selected ? "border-foreground bg-foreground text-background" : "border-white/90 bg-black/20",
            )}
          >
            {selected && <CheckIcon className="size-3.5" strokeWidth={3} />}
          </span>
        )}
      </div>
      <div className="space-y-1.5 p-3">
        <h3 className="line-clamp-2 text-sm leading-snug font-medium">{item.title}</h3>
        {publicView && item.summary && <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.summary}</p>}
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {!publicView && item.status ? (
            <StatusBadge status={item.status} />
          ) : (
            <span className="flex shrink-0 items-center gap-1">
              <TypeIcon type={item.type} className="size-3.5" />
              {getItemTypeLabel(item.type)}
            </span>
          )}
          {item.domain && (
            <span className="flex min-w-0 items-center gap-1">
              <span aria-hidden className="text-border">•</span>
              <InlineFavicon src={item.faviconUrl} />
              <span className="truncate">{item.domain}</span>
            </span>
          )}
        </div>
      </div>
    </>
  );

  const className = cn(
    "group flex h-full flex-col justify-start overflow-hidden rounded-xl border bg-card text-left transition-all outline-none hover:border-ring/40 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring/40",
    "animate-in fade-in-0 duration-300",
    selected && "ring-2 ring-foreground",
    highlight && "ring-2 ring-sky-500/60",
  );

  if (onOpen) {
    return (
      <button type="button" onClick={() => onOpen(item)} className={className} aria-pressed={selecting ? selected : undefined}>
        {body}
      </button>
    );
  }
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {body}
    </a>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function ItemGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>;
}

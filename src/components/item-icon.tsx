"use client";

import { useState } from "react";
import type { Item } from "@/lib/items/types";
import { cn } from "@/lib/utils";
import { RemoteImage } from "./remote-image";
import { TypeIcon } from "./type-icon";

/** The site's favicon, falling back to the item type's icon if there is none or it fails to load. */
export function ItemIcon({ item, className }: { item: Pick<Item, "faviconUrl" | "type">; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground", className)}>
      {item.faviconUrl && !failed ? (
        <RemoteImage src={item.faviconUrl} className="size-4.5 rounded-[3px]" onFail={() => setFailed(true)} />
      ) : (
        <TypeIcon type={item.type} />
      )}
    </div>
  );
}

/** A small favicon for inline use, hidden if it can't load. */
export function InlineFavicon({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <RemoteImage src={src} className="size-3.5 shrink-0 rounded-[2px]" onFail={() => setFailed(true)} />;
}

/** The item's preview picture, or its icon when there's no picture. */
export function ItemMedia({ item, className }: { item: Pick<Item, "faviconUrl" | "type" | "imageUrl">; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!item.imageUrl || failed) {
    return <ItemIcon item={item} className={cn("rounded-xl [&_img]:size-5 [&_svg]:size-5", className)} />;
  }
  return (
    <div className={cn("shrink-0 overflow-hidden rounded-xl border bg-muted", className)}>
      <RemoteImage src={item.imageUrl} className="size-full object-cover" onFail={() => setFailed(true)} />
    </div>
  );
}

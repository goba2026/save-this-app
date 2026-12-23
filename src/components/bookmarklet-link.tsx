"use client";

import { useEffect, useRef } from "react";
import { BookmarkPlusIcon } from "lucide-react";

/**
 * A link you drag to the browser's bookmarks bar. React refuses "javascript:" links,
 * so the address is set directly on the element after it appears.
 */
export function BookmarkletLink({ siteUrl }: { siteUrl: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const code = `javascript:(()=>{window.open(${JSON.stringify(`${siteUrl}/save?url=`)}+encodeURIComponent(location.href),'savethis','width=420,height=300')})()`;
    ref.current?.setAttribute("href", code);
  }, [siteUrl]);

  return (
    <a
      ref={ref}
      onClick={(e) => e.preventDefault()}
      draggable
      className="inline-flex h-10 cursor-grab items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium shadow-sm active:cursor-grabbing"
      title="Drag me to your bookmarks bar"
    >
      <BookmarkPlusIcon className="size-4" />
      Save This
    </a>
  );
}

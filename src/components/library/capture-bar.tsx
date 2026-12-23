"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpIcon, LinkIcon, StickyNoteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

const LOOKS_LIKE_URL = /^(https?:\/\/|www\.)\S+$|^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i;

function isTypingTarget(el: EventTarget | null) {
  return el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

export function CaptureBar({ onSave }: { onSave: (input: string) => Promise<boolean> }) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const trimmed = value.trim();
  const isUrl = LOOKS_LIKE_URL.test(trimmed);

  useEffect(() => {
    if (window.matchMedia("(min-width: 640px)").matches) textareaRef.current?.focus();

    // Paste anywhere on the page to capture it.
    const onPaste = (e: ClipboardEvent) => {
      if (isTypingTarget(e.target) || document.querySelector("[role=dialog]")) return;
      const text = e.clipboardData?.getData("text");
      if (!text?.trim()) return;
      e.preventDefault();
      setValue(text.trim());
      textareaRef.current?.focus();
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  async function submit() {
    if (!trimmed) return;
    setValue("");
    const ok = await onSave(trimmed);
    // If saving failed, give the text back so nothing is lost.
    if (!ok) setValue((current) => current || trimmed);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="group rounded-xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-[border-color,box-shadow] focus-within:border-ring/60 focus-within:shadow-[0_0_0_4px_color-mix(in_oklch,var(--ring)_12%,transparent)]"
    >
      <label htmlFor="capture" className="sr-only">
        Save a link or thought
      </label>
      <textarea
        id="capture"
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        rows={1}
        placeholder="Save a link or thought…"
        className="field-sizing-content block max-h-60 min-h-14 w-full resize-none bg-transparent px-4 pt-4 pb-1 text-base leading-relaxed sm:text-[15px] outline-none placeholder:text-muted-foreground/80"
      />
      <div className="flex items-center justify-between gap-3 px-3 pb-3 pl-4">
        <span
          className={cn(
            "flex items-center gap-1.5 text-xs text-muted-foreground transition-opacity",
            trimmed ? "opacity-100" : "opacity-0",
          )}
          aria-live="polite"
        >
          {isUrl ? <LinkIcon className="size-3.5" /> : <StickyNoteIcon className="size-3.5" />}
          {isUrl ? "Link" : "Note"}
        </span>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
            <Kbd>⏎</Kbd> to save · <Kbd>⇧⏎</Kbd> new line
          </span>
          <Button type="submit" size="sm" disabled={!trimmed} className="rounded-lg">
            Save
            <ArrowUpIcon className="size-3.5" />
          </Button>
        </div>
      </div>
    </form>
  );
}

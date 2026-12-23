"use client";

import { useState, useSyncExternalStore } from "react";
import { Library } from "@/components/library/library";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { demoStore } from "@/lib/items/api-client";
import { LAYOUT_COOKIE, parseLayout } from "@/lib/layout";

const SETUP_URL = "https://github.com/goba2026/save-this-app#quick-start";
const noUpdates = () => () => {};

function savedLayout() {
  const cookie = document.cookie.split("; ").find((c) => c.startsWith(`${LAYOUT_COOKIE}=`));
  return parseLayout(cookie?.split("=")[1]);
}

export function DemoApp() {
  // The library lives in the browser, so it can only be shown once the page is running there.
  const inBrowser = useSyncExternalStore(noUpdates, () => true, () => false);
  const [resets, setResets] = useState(0);

  function reset() {
    demoStore.reset();
    setResets((n) => n + 1);
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 sm:px-6">
      <header className="flex h-16 items-center justify-between sm:h-20">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="text-[15px] font-semibold tracking-[-0.01em]">Save This</span>
          <span className="rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">Demo</span>
        </div>
        <ThemeToggle />
      </header>

      <aside
        aria-label="About this demo"
        className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
      >
        <p>
          <strong className="font-semibold">This is a demo with a sample library.</strong> What you add stays in this browser. It can&apos;t
          read web pages, so saved links get a basic title and no picture. AI, sharing, importing, backups and saving from your phone are
          also off.
        </p>
        <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
          <a href={SETUP_URL} className="py-1 font-medium underline underline-offset-4">
            Set up the real one
          </a>
          <button type="button" onClick={reset} className="cursor-pointer py-1 font-medium underline underline-offset-4">
            Reset demo
          </button>
        </p>
      </aside>

      <main className="pt-4 sm:pt-6">
        {inBrowser ? (
          <Library
            key={resets}
            initialItems={demoStore.list()}
            initialCounts={demoStore.counts()}
            initialCollections={demoStore.collections()}
            initialLayout={savedLayout()}
            aiEnabled={false}
          />
        ) : (
          <Skeleton className="h-28 w-full rounded-xl" />
        )}
      </main>
    </div>
  );
}

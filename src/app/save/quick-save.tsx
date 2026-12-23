"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckIcon, LoaderCircleIcon, TriangleAlertIcon } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { getItemTypeLabel } from "@/lib/item-types";
import { createItem } from "@/lib/items/api-client";
import type { Item } from "@/lib/items/types";

type State = { status: "saving" } | { status: "done"; item: Item; duplicate: boolean } | { status: "error"; message: string };

export function QuickSave({ input }: { input: string }) {
  const [state, setState] = useState<State>(input ? { status: "saving" } : { status: "error", message: "Nothing to save." });
  const started = useRef(false);

  useEffect(() => {
    if (!input || started.current) return;
    started.current = true;
    createItem(input)
      .then(({ item, duplicate }) => {
        setState({ status: "done", item, duplicate });
        // Close the little popup window automatically when it was opened by the browser button.
        if (window.opener) setTimeout(() => window.close(), 1800);
      })
      .catch((error) => setState({ status: "error", message: error instanceof Error ? error.message : "Couldn't save" }));
  }, [input]);

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-xs text-center">
        <Logo className="mx-auto size-8" />
        {state.status === "saving" && (
          <p className="mt-5 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <LoaderCircleIcon className="size-4 animate-spin" /> Saving…
          </p>
        )}
        {state.status === "done" && (
          <>
            <p className="mt-5 flex items-center justify-center gap-2 text-sm font-medium">
              <CheckIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
              {state.duplicate ? "Already in your library" : `Saved to ${getItemTypeLabel(state.item.type)}`}
            </p>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{state.item.title}</p>
          </>
        )}
        {state.status === "error" && (
          <p className="mt-5 flex items-center justify-center gap-2 text-sm text-destructive">
            <TriangleAlertIcon className="size-4" /> {state.message}
          </p>
        )}
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/">Open library</Link>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => window.close()}>
            Close
          </Button>
        </div>
      </div>
    </main>
  );
}

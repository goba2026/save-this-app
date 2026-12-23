"use client";

import { useState } from "react";
import { LoaderCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { CopyField } from "@/components/copy-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { shareCollection, unshareCollection } from "@/lib/items/api-client";
import type { Collection } from "@/lib/items/types";

export function ShareListDialog({
  collection,
  onClose,
  onChanged,
}: {
  collection: Collection | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const token = collection?.shareToken;
  const link = token && typeof window !== "undefined" ? `${window.location.origin}/s/${token}` : null;

  async function run(action: () => Promise<unknown>, error: string) {
    setBusy(true);
    try {
      await action();
      onChanged();
    } catch {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  }

  async function shareNative() {
    if (!link || !collection) return;
    try {
      await navigator.share({ title: collection.name, url: link });
    } catch {
      // The person closed the share sheet.
    }
  }

  return (
    <Dialog open={collection !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="text-base font-semibold">Share &ldquo;{collection?.name}&rdquo;</DialogTitle>
        <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Anyone with the link can see this list&apos;s items, but not your notes, status or favorites. They can&apos;t change
          anything.
        </DialogDescription>
        <div className="mt-5">
          {link ? (
            <div className="space-y-4">
              <CopyField label="Link" value={link} />
              <div className="flex flex-wrap justify-between gap-2">
                <Button
                  variant="destructive-ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => run(() => unshareCollection(collection!.id), "Couldn't stop sharing")}
                >
                  Stop sharing
                </Button>
                <div className="flex gap-2">
                  {typeof navigator !== "undefined" && "share" in navigator && (
                    <Button variant="outline" size="sm" onClick={shareNative}>
                      Share…
                    </Button>
                  )}
                  <Button size="sm" onClick={onClose}>
                    Done
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button size="sm" disabled={busy} onClick={() => run(() => shareCollection(collection!.id), "Couldn't create a link")}>
                {busy && <LoaderCircleIcon className="animate-spin" />}
                Create link
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

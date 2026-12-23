"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Collection } from "@/lib/items/types";

/** Demo version: a shared link needs a server, so this only explains what the real app does. */
export function ShareListDialog({ collection, onClose }: { collection: Collection | null; onClose: () => void; onChanged: () => void }) {
  return (
    <Dialog open={collection !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="text-base font-semibold">Sharing isn&apos;t available in the demo</DialogTitle>
        <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
          In your own copy, this creates a read-only link to the list. Your notes, status and favorites stay private.
        </DialogDescription>
        <div className="mt-5 flex justify-end">
          <Button size="sm" onClick={onClose}>
            Got it
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

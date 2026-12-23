"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2Icon, FileUpIcon, LoaderCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FORMAT_LABELS, parseImportFile, type ImportEntry, type ImportFormat } from "@/lib/import/parse";
import { cleanUrl } from "@/lib/ingest/parse-input";
import { importBatch } from "@/lib/items/api-client";
import { cn } from "@/lib/utils";

const BATCH_SIZE = 8;

interface Parsed {
  files: { name: string; format: ImportFormat; count: number }[];
  entries: ImportEntry[];
}

type Phase =
  | { step: "pick" }
  | { step: "review"; parsed: Parsed }
  | { step: "importing" | "done"; total: number; added: number; duplicate: number; failed: number; stopped?: boolean };

/** Combines entries from several files, keeping only the first copy of each link (ignoring tracking junk). */
function combine(results: { entries: ImportEntry[] }[]): ImportEntry[] {
  const seen = new Set<string>();
  return results
    .flatMap((r) => r.entries)
    .filter((e) => {
      if (!e.url) return true;
      const key = cleanUrl(e.url);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function ImportPanel() {
  const [phase, setPhase] = useState<Phase>({ step: "pick" });
  const [folderLists, setFolderLists] = useState(true);
  const [dragging, setDragging] = useState(false);
  const cancelled = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Warn before leaving mid-import.
  useEffect(() => {
    if (phase.step !== "importing") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase.step]);

  async function readFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    const files = await Promise.all(
      [...fileList].map(async (file) => ({ name: file.name, ...parseImportFile(file.name, await file.text()) })),
    );
    const entries = combine(files);
    if (entries.length === 0) {
      toast.error("No links found in that file", { description: "Check the help below for which files to use." });
      return;
    }
    setPhase({
      step: "review",
      parsed: { entries, files: files.map((f) => ({ name: f.name, format: f.format, count: f.entries.length })) },
    });
  }

  async function start(entries: ImportEntry[]) {
    cancelled.current = false;
    const tally = { total: entries.length, added: 0, duplicate: 0, failed: 0 };
    setPhase({ step: "importing", ...tally });
    for (let i = 0; i < entries.length && !cancelled.current; i += BATCH_SIZE) {
      const batch = entries.slice(i, i + BATCH_SIZE);
      try {
        const results = await importBatch(batch, folderLists);
        for (const r of results) tally[r] += 1;
      } catch {
        tally.failed += batch.length;
      }
      setPhase({ step: "importing", ...tally });
    }
    setPhase({ step: "done", ...tally, stopped: cancelled.current });
  }

  if (phase.step === "pick") {
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          readFiles(e.dataTransfer.files);
        }}
        className={cn(
          "mt-8 flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors",
          dragging ? "border-ring bg-accent" : "border-border",
        )}
      >
        <FileUpIcon className="size-6 text-muted-foreground" strokeWidth={1.75} />
        <p className="mt-3 text-sm font-medium">Drop files here</p>
        <p className="mt-1 text-xs text-muted-foreground">Bookmarks (.html), Google Maps (.csv, .json), backups, or text with links</p>
        <Button className="mt-5" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
          Choose files
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".html,.htm,.csv,.json,.txt,text/plain"
          className="hidden"
          onChange={(e) => readFiles(e.target.files)}
        />
      </div>
    );
  }

  if (phase.step === "review") {
    const { entries, files } = phase.parsed;
    const folders = [...new Set(entries.flatMap((e) => (e.restore ? e.restore.lists : e.folder ? [e.folder] : [])))];
    const isRestore = entries.some((e) => e.restore);
    return (
      <div className="mt-8 rounded-xl border bg-card p-5">
        <p className="text-base font-semibold">
          Found {entries.length} item{entries.length === 1 ? "" : "s"}
        </p>
        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
          {files.map((f) => (
            <li key={f.name} className="truncate">
              {f.name} · {FORMAT_LABELS[f.format]} · {f.count}
            </li>
          ))}
        </ul>
        {folders.length > 0 && !isRestore && (
          <label className="mt-5 flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={folderLists}
              onChange={(e) => setFolderLists(e.target.checked)}
              className="mt-0.5 size-4 accent-foreground"
            />
            <span>
              Turn folders into lists
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {folders.slice(0, 6).join(", ")}
                {folders.length > 6 && ` and ${folders.length - 6} more`}
              </span>
            </span>
          </label>
        )}
        <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
          Each link&apos;s page is read for its title and picture, so this takes about a second per item. Keep this page open
          until it finishes.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setPhase({ step: "pick" })}>
            Back
          </Button>
          <Button size="sm" onClick={() => start(entries)}>
            Import {entries.length} item{entries.length === 1 ? "" : "s"}
          </Button>
        </div>
      </div>
    );
  }

  const { total, added, duplicate, failed } = phase;
  const done = added + duplicate + failed;
  const finished = phase.step === "done";
  return (
    <div className="mt-8 rounded-xl border bg-card p-5" aria-live="polite">
      <div className="flex items-center gap-2 text-base font-semibold">
        {finished ? (
          <CheckCircle2Icon className="size-5 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <LoaderCircleIcon className="size-5 animate-spin text-muted-foreground" />
        )}
        {finished ? (phase.stopped ? "Import stopped" : "Import finished") : `Importing… ${done} of ${total}`}
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-foreground transition-[width] duration-500" style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
        <Stat label="Added" value={added} />
        <Stat label="Already saved" value={duplicate} />
        <Stat label="Couldn't import" value={failed} />
      </dl>
      <div className="mt-5 flex justify-end gap-2">
        {finished ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => setPhase({ step: "pick" })}>
              Import more
            </Button>
            <Button size="sm" asChild>
              <Link href="/">Go to library</Link>
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => (cancelled.current = true)}>
            Stop
          </Button>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-muted/60 px-2 py-2.5">
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
      <dt className="text-xs text-muted-foreground">{label}</dt>
    </div>
  );
}

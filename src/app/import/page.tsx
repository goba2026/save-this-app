import type { Metadata } from "next";
import { connection } from "next/server";
import { AppHeader } from "@/components/app-header";
import { requireSignedIn } from "@/lib/session";
import { ImportPanel } from "./import-panel";

export const metadata: Metadata = { title: "Import · Save This" };

export default async function ImportPage() {
  await connection(); // Check sign-in on every visit, not once at build time.
  await requireSignedIn("/import");
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 sm:px-6">
      <AppHeader />
      <main className="pt-4 sm:pt-10">
        <h1 className="text-xl font-semibold tracking-[-0.015em]">Import</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Bring in links you&apos;ve saved elsewhere. Anything already in your library is skipped, so it&apos;s safe to import
          the same file twice.
        </p>
        <ImportPanel />
        <section className="mt-12 space-y-5 text-sm leading-relaxed">
          <h2 className="text-base font-semibold">How to get your files</h2>
          <Help title="Safari bookmarks (Mac)">
            In Safari, choose <b>File → Export → Bookmarks…</b> and save the file.
          </Help>
          <Help title="Chrome bookmarks">
            Open <b>chrome://bookmarks</b>, click the <b>⋮</b> menu at the top right, and choose <b>Export bookmarks</b>.
          </Help>
          <Help title="Google Maps saved places">
            Go to <b>takeout.google.com</b>, click <b>Deselect all</b>, then tick <b>Saved</b> (your lists) and <b>Maps (your
            places)</b>. Create the export, download the zip from the email, and open it. Import the <b>.csv</b> files from the
            “Saved” folder (one per list) and <b>Saved Places.json</b>.
          </Help>
          <Help title="Notes or messages to yourself">
            Copy the text into a plain text file and import it. Every link in it is saved.
          </Help>
          <Help title="Save This backup">
            A file from <b>⋯ → Download full backup</b> restores everything, including notes, status and lists.
          </Help>
        </section>
      </main>
    </div>
  );
}

function Help({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-medium">{title}</h3>
      <p className="mt-1 text-muted-foreground [&_b]:font-medium [&_b]:text-foreground">{children}</p>
    </div>
  );
}

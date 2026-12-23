import type { Metadata } from "next";
import { LaptopIcon, SmartphoneIcon, TriangleAlertIcon } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { BookmarkletLink } from "@/components/bookmarklet-link";
import { CopyField } from "@/components/copy-field";
import { getApiToken, isAuthEnabled } from "@/lib/auth";
import { requireSignedIn } from "@/lib/session";
import { siteUrl } from "@/lib/site-url";

export const metadata: Metadata = { title: "Save from anywhere · Save This" };

export default async function ConnectPage() {
  await requireSignedIn();
  const base = await siteUrl();
  const endpoint = `${base}/api/items`;
  const authEnabled = isAuthEnabled();
  const token = authEnabled ? await getApiToken() : null;
  const isLocal = /localhost|127\.0\.0\.1/.test(base);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 sm:px-6">
      <AppHeader />
      <main className="pt-4 sm:pt-10">
        <h1 className="text-xl font-semibold tracking-[-0.015em]">Save from anywhere</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Save the page you&apos;re looking at in one click on your Mac, or from any app on your iPhone.
        </p>

        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <LaptopIcon className="size-4 text-muted-foreground" /> On your Mac
          </h2>
          <ol className="mt-4 space-y-6">
            <Step n={1} title="Show your bookmarks bar">
              In Safari choose <b>View → Show Favorites Bar</b>. In Chrome press <b>⌘ Shift B</b>.
            </Step>
            <Step n={2} title="Drag this button onto the bar">
              <div className="mt-2">
                <BookmarkletLink siteUrl={base} />
              </div>
            </Step>
            <Step n={3} title="Click it on any page">
              A small window saves the page and closes by itself. If your browser blocks it, allow pop-ups for this site.
            </Step>
          </ol>
        </section>

        <h2 className="mt-14 flex items-center gap-2 text-base font-semibold">
          <SmartphoneIcon className="size-4 text-muted-foreground" /> On your iPhone
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Add <strong className="font-medium text-foreground">Save This</strong> to the Share Sheet with the built-in
          Shortcuts app. Then, from Safari, Instagram, Maps or any app, tap Share → Save This.
        </p>

        {(isLocal || !authEnabled) && (
          <div className="mt-6 flex gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm leading-relaxed">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              {isLocal && <p>Your phone can&apos;t reach an app running on this computer. Deploy the app first (see the README), then open this page on the deployed site.</p>}
              {!authEnabled && <p>No password is set, so there&apos;s no access token. Set <code className="font-mono text-[13px]">APP_PASSWORD</code> before deploying.</p>}
            </div>
          </div>
        )}

        <div className="mt-8 space-y-4">
          <CopyField label="Address" value={endpoint} />
          {token && <CopyField label="Access token (keep this private)" value={token} secret />}
        </div>

        <ol className="mt-10 space-y-6">
          <Step n={1} title="Create the shortcut">
            Open the <b>Shortcuts</b> app, tap <b>+</b>, and name it <b>Save This</b> (tap the name at the top).
          </Step>
          <Step n={2} title="Show it in the Share Sheet">
            Tap the <b>ⓘ</b> button (bottom of the screen), turn on <b>Show in Share Sheet</b>, then tap <b>Done</b>. At the
            top of the shortcut, tap <b>Receive … from Share Sheet</b> and make sure <b>URLs</b>, <b>Safari web pages</b> and{" "}
            <b>Text</b> are selected.
          </Step>
          <Step n={3} title="Send it to your library">
            Search for and add the <b>Get Contents of URL</b> action. Tap the URL placeholder and paste the <b>Address</b>{" "}
            above. Tap the <b>›</b> arrow to show more options, then set:
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <b>Method:</b> POST
              </li>
              <li>
                <b>Headers:</b> add one with key <code className="font-mono text-[13px]">Authorization</code> and value{" "}
                <code className="font-mono text-[13px]">Bearer </code> followed by your access token (with a space after
                “Bearer”)
              </li>
              <li>
                <b>Request Body:</b> JSON. Add a <b>Text</b> field with key <code className="font-mono text-[13px]">input</code>,
                and for its value choose the <b>Shortcut Input</b> variable
              </li>
            </ul>
          </Step>
          <Step n={4} title="Confirm it worked (optional)">
            Add a <b>Show Notification</b> action with the text <b>Saved ✓</b>.
          </Step>
          <Step n={5} title="Try it">
            In Safari, open any page, tap <b>Share</b>, scroll down and tap <b>Save This</b>. It appears in your library a few
            seconds later. Tip: in the Share Sheet, tap <b>Edit Actions</b> to move Save This near the top.
          </Step>
        </ol>
      </main>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium text-muted-foreground tabular-nums">
        {n}
      </span>
      <div className="min-w-0 space-y-1">
        <h2 className="text-sm font-medium">{title}</h2>
        <div className="text-sm leading-relaxed text-muted-foreground [&_b]:font-medium [&_b]:text-foreground">{children}</div>
      </div>
    </li>
  );
}

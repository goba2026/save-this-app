<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Save This — project notes

Personal "save anything" library. Next.js App Router + TypeScript + Tailwind v4, SQLite via libSQL + Drizzle.

- Saving flow: `POST /api/items` → `lib/ingest` (link vs note, fetch page metadata) → `lib/enrich` (rules always; Claude when `ANTHROPIC_API_KEY` is set, falling back to rules on any error) → `lib/items/repository`.
- Auth: `src/proxy.ts` + `lib/auth.ts`. Off unless `APP_PASSWORD` is set; browsers use a signed cookie, the iPhone Shortcut uses `Authorization: Bearer <token>` (token shown on `/connect`). API routes also call `rejectUnauthorized`.
- AI search: `POST /api/search` → `lib/search/ai-search.ts` sends a compact numbered library (cached prompt block) to Claude and maps returned numbers back to items.
- Shared Claude client/model: `lib/anthropic.ts`. Builds on Vercel fail fast if `DATABASE_URL` or `APP_PASSWORD` is missing (`src/db/migrate.ts`).
- Links: `lib/ingest/page-details.ts` merges the page's metadata, oEmbed (YouTube/TikTok/X/Vimeo/Spotify/Reddit) and Google/Apple Maps URL parsing. URLs are cleaned of tracking params (`cleanUrl`) and de-duplicated on save.
- Items also have `notes`, `status` (`lib/item-status.ts`) and collections (`collections` + `item_collections` tables). Deletes are delayed client-side for undo.
- Views: list / gallery (`components/item-card.tsx`) / map (`components/library/map-view.tsx`, Leaflet + OpenStreetMap tiles, loaded client-only). Layout is remembered in the `save-this-layout` cookie (`lib/layout.ts`).
- Places: coordinates live in `metadata.latitude/longitude` (strings). Addresses are geocoded with Nominatim (`lib/ingest/geocode.ts`, throttled to 1 req/s).
- Import: files are parsed in the browser (`lib/import/parse.ts`) and sent in batches to `POST /api/import` (`lib/import/run.ts`).
- Sharing: `collections.share_token` → public read-only page `/s/[token]` (excluded from the proxy; strips notes/status/favorites). Bulk actions: `POST /api/items/bulk`. Bookmarklet target: `/save?url=`.
- Item types live in `src/lib/item-types.ts` (+ icon in `components/type-icon.tsx`).
- Schema changes: edit `src/db/schema.ts`, run `npm run db:generate`; migrations apply automatically on `npm run dev`/`build`.
- UI components in `components/ui` are hand-written shadcn/ui-style primitives on `radix-ui`.
- Before committing: `npm test && npm run typecheck && npm run lint`.

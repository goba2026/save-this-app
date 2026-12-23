# Save This

A personal, searchable second brain for things you find online. Paste a link or a thought, and it's saved, classified and tagged automatically, ready to find later.

**[Try the demo](https://goba2026.github.io/save-this-app/)** in your browser. It has a sample library, so there is nothing to install or sign up for. It can't read web pages, use AI or share lists; your own copy can.

![Save This showing a sample library](docs/screenshot.png)

Each person runs their own private copy. To put yours online, see [Deploying](#deploying-so-it-works-on-your-phone).

## Quick start

You need [Node.js](https://nodejs.org) 22.

**1. Get the code.** Click the green **Code** button at the top of this GitHub page, choose **Download ZIP**, and unzip it. Then open a terminal in the unzipped folder (on a Mac: type `cd ` with a space, drag the folder into the Terminal window, and press Enter). If you use Git, run this instead:

```bash
git clone https://github.com/goba2026/save-this-app.git
cd save-this-app
```

**2. Start the app.** In that same terminal:

```bash
npm install      # first time only: downloads the libraries the app uses
npm run dev      # starts the app
```

Then open **http://localhost:3000**.

The first `npm run dev` creates your database at `data/save-this.db`. Stop the app with `Ctrl + C`.

## Optional: turn on AI organization

Without AI, the app uses built-in rules to organize what you save. That works well for well-known sites and pages with good metadata. With an Anthropic API key, Claude writes a clean title, a short summary and good tags, and pulls out details like cuisine or location.

1. Create an API key at https://console.anthropic.com (Settings → API Keys). This requires adding billing credit.
2. Copy the example settings file: `cp .env.example .env.local`
3. Open `.env.local` and paste your key after `ANTHROPIC_API_KEY=`
4. Restart the app (`Ctrl + C`, then `npm run dev`).

If the key is missing, invalid, or the AI call fails, items are still saved using the rules.

## Everyday use

- **Save:** paste into the box at the top and press Enter. You can also paste anywhere on the page. Saving the same link twice just points you to the one you already have.
- **Save from your Mac or iPhone:** **⋯ → Save from iPhone & Mac** has a one-click browser button and the iPhone Share Sheet setup.
- **Import:** **⋯ → Import bookmarks & places** brings in Safari/Chrome bookmarks, Google Maps saved places (from Google Takeout), lists of links, or a Save This backup.
- **Search:** press `/`, then type. Search covers titles, summaries, tags, your notes, and links.
- **Ask AI:** type a question like *"hotels I saved for Japan"* and press Enter (or click **Ask AI**). This needs an Anthropic API key.
- **Views:** switch between **List**, **Gallery** (big pictures) and **Map** (places with a location; tap **Near me**). Your choice is remembered.
- **Filter:** the pills under the search bar (All, Favorites, Restaurants, …), status filters (*Want to try*, *Tried*, *Loved*) and **Lists**.
- **Select several:** tap **Select**, pick items, then set their status, add them to a list, star them or delete them together.
- **Share a list:** open a list and tap the share icon to create a read-only link. Your notes, status and favorites stay private. **Stop sharing** turns the link off.
- **Open an item** to set its status, write notes, add it to lists, or edit it. Its **⋯** menu has Share, Copy link, Refresh details and Delete (with undo).
- **Back up:** **⋯ → Download spreadsheet / full backup**.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the app locally |
| `npm test` | Run the automated tests |
| `npm run build:demo` | Create the public demo in `demo/out` |
| `npm run typecheck` | Check the code for type errors |
| `npm run lint` | Check the code for common mistakes |
| `npm run db:studio` | Browse the database in your web browser |
| `npm run db:generate` | After changing `src/db/schema.ts`, create a migration |

## Project layout

```
src/
  app/                 Pages and the web API
    page.tsx           The home screen (plus login/ and connect/ pages)
    api/               The API used by the page and the iPhone shortcut
  components/          UI building blocks
    library/           Capture box, search/filters, item list, detail panel
    ui/                Generic buttons, inputs, sheet (shadcn/ui style)
  db/                  Database schema, connection and migration runner
  lib/
    item-types.ts      The list of item types (add new types here)
    ingest/            Saving pipeline: link vs note, fetching page metadata
    enrich/            Classification: rules.ts (always on) and ai.ts (Claude)
    search/            Keyword search terms and AI search
    items/             Database queries, validation
    auth.ts            Password, login sessions and the iPhone access token
  proxy.ts             Blocks every request that isn't signed in (when a password is set)
demo/                  The public demo: sample library kept in the browser, no server
drizzle/               Database migrations (generated)
data/                  Your local database (not committed to git)
```

## Deploying (so it works on your phone)

You'll use two free services: **Turso** stores your library in the cloud, and **Vercel** runs the app. Allow about 20 minutes.

### 1. Create the cloud database (Turso)

1. Go to https://turso.tech and sign up with GitHub.
2. Create a database (any name, e.g. `save-this`). Choose the location closest to you.
3. On the database's page, copy its **URL** (it starts with `libsql://`).
4. Create a **token** for the database and copy it.

### 2. Create your secrets

- **APP_PASSWORD**: the password you'll type to sign in. Make it a good one.
- **AUTH_SECRET**: a long random string. In the Terminal app, run `openssl rand -base64 32` and copy the output.

### 3. Deploy on Vercel

1. Go to https://vercel.com and sign up with GitHub.
2. Fork this repository on GitHub, then in Vercel click **Add New → Project** and import your fork.
3. Before clicking Deploy, open **Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `APP_PASSWORD` | your password |
   | `AUTH_SECRET` | the random string |
   | `DATABASE_URL` | the Turso URL (`libsql://…`) |
   | `DATABASE_AUTH_TOKEN` | the Turso token |
   | `ANTHROPIC_API_KEY` | your Anthropic key (optional, for AI) |

4. Click **Deploy**. When it finishes, open your new address (something like `save-this-yourname.vercel.app`) and sign in.

If a variable is missing, the deployment stops and tells you which one to add. Add it under **Settings → Environment Variables**, then redeploy from the **Deployments** tab.

### 4. Connect your iPhone

Open your deployed site on your iPhone, sign in, and choose **Save from iPhone & Mac** from the **⋯** menu at the top. Follow the steps to create the **Save This** shortcut. Tip: in Safari, tap Share → **Add to Home Screen** to open the app like a regular app.

**Note:** your deployed app starts with an empty library. Items saved on your computer stay in your local file. To use the cloud library on your computer too, put the same `DATABASE_URL` and `DATABASE_AUTH_TOKEN` in your `.env.local`.

## License

[MIT](LICENSE)

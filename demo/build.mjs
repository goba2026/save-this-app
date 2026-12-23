// Builds the public demo: the real interface with a sample library, as plain files with no server.
//
//   npm run build:demo                                → demo/out, for the root of a website
//   DEMO_BASE_PATH=/save-this-app npm run build:demo   → for a subfolder, as on GitHub Pages
//
// It copies src/ to a work folder, leaves out everything that needs a server,
// puts the files in demo/overlay/ on top, and runs a static Next.js build there.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const demo = dirname(fileURLToPath(import.meta.url));
const root = dirname(demo);
const work = join(root, ".demo-build");
const out = join(demo, "out");

rmSync(work, { recursive: true, force: true });
mkdirSync(work);
cpSync(join(root, "src"), join(work, "src"), { recursive: true });

const SERVER_ONLY = [
  "proxy.ts", "db", "app/api", "app/connect", "app/import", "app/login", "app/s", "app/save", "app/manifest.ts",
  "components/app-header.tsx", "components/app-menu.tsx",
  "lib/__tests__", "lib/session.ts", "lib/site-url.ts", "lib/auth.ts", "lib/anthropic.ts", "lib/import/run.ts",
  "lib/ingest/index.ts", "lib/items/repository.ts", "lib/search/ai-search.ts", "lib/enrich/index.ts", "lib/enrich/ai.ts",
];
for (const path of SERVER_ONLY) {
  if (!existsSync(join(work, "src", path))) throw new Error(`demo/build.mjs: src/${path} no longer exists`);
  rmSync(join(work, "src", path), { recursive: true });
}
// Only types are used from the database schema.
mkdirSync(join(work, "src/db"));
cpSync(join(root, "src/db/schema.ts"), join(work, "src/db/schema.ts"));

cpSync(join(demo, "overlay"), join(work, "src"), { recursive: true });
mkdirSync(join(work, "demo"));
for (const file of ["samples.ts", "store.ts"]) cpSync(join(demo, file), join(work, "demo", file));
for (const file of ["package.json", "tsconfig.json", "postcss.config.mjs"]) cpSync(join(root, file), join(work, file));

writeFileSync(
  join(work, "next.config.mjs"),
  `export default ${JSON.stringify({
    output: "export",
    basePath: process.env.DEMO_BASE_PATH || "",
    agentRules: false,
  })};\n`,
);

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
// Turbopack would also pick up the real app's src/proxy.ts from the folder above.
const { status } = spawnSync(process.execPath, [next, "build", "--webpack"], {
  cwd: work,
  stdio: "inherit",
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
});
if (status !== 0) process.exit(status ?? 1);

rmSync(out, { recursive: true, force: true });
cpSync(join(work, "out"), out, { recursive: true });
rmSync(work, { recursive: true, force: true });
console.log("✓ Demo built in demo/out");

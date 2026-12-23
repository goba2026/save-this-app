// Brings the database up to date with the latest schema.
// Runs automatically before `npm run dev` and `npm run build`.
import { mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { databaseConfig } from "./config";

// Stop a deployment that would be unsafe or lose data, with a clear explanation.
function checkDeploymentSettings() {
  if (!process.env.VERCEL) return;
  const problems: string[] = [];
  if (!process.env.DATABASE_URL) {
    problems.push("DATABASE_URL is not set. Vercel can't keep a local database file, so your saves would be lost.");
  }
  if (!process.env.APP_PASSWORD) {
    problems.push("APP_PASSWORD is not set. Without it, anyone with your link could read and change your library.");
  }
  if (problems.length) {
    console.error(`\n✗ Deployment settings need attention:\n  - ${problems.join("\n  - ")}\n  Add them in Vercel → your project → Settings → Environment Variables, then redeploy.\n`);
    process.exit(1);
  }
}

async function main() {
  // Pick up local settings (e.g. DATABASE_URL) when run on your own computer.
  try {
    process.loadEnvFile(".env.local");
  } catch {}
  checkDeploymentSettings();
  const config = databaseConfig();
  if (config.url.startsWith("file:")) mkdirSync("data", { recursive: true });

  const client = createClient(config);
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  client.close();
  console.log("✓ Database is up to date");
}

main().catch((error) => {
  console.error("Database migration failed:", error);
  process.exit(1);
});

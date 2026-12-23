import "server-only";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { databaseConfig } from "./config";

// Reuse one connection across hot reloads in development.
const globalForDb = globalThis as unknown as {
  client?: ReturnType<typeof createClient>;
};

const client = globalForDb.client ?? createClient(databaseConfig());
if (process.env.NODE_ENV !== "production") globalForDb.client = client;

export const db = drizzle(client, { schema });

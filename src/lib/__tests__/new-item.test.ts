import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

// A throwaway database. The app reuses globalThis.client when there is one (see src/db/index.ts).
const folder = mkdtempSync(path.join(tmpdir(), "save-this-test-"));
const client = createClient({ url: `file:${path.join(folder, "test.db")}` });
(globalThis as unknown as { client: typeof client }).client = client;
after(() => {
  client.close();
  rmSync(folder, { recursive: true, force: true });
});

test("a new item is stored with one database call, and its lists still load later", async (t) => {
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  const { addToCollections, findOrCreateCollection, getItem, insertItem } = await import("../items/repository");

  const execute = t.mock.method(client, "execute");
  const item = await insertItem({ kind: "note", title: "Noodle place", type: "note" });
  assert.equal(execute.mock.callCount(), 1);
  assert.deepEqual(await getItem(item.id), item);

  const listId = await findOrCreateCollection("Food");
  await addToCollections(item.id, [listId]);
  assert.deepEqual((await getItem(item.id))?.collectionIds, [listId]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlainLinks } from "../import/parse";
import { normalizeTags } from "../items/tags";

test("helpers used in the browser don't load zod", () => {
  assert.equal(parsePlainLinks("https://a.test/").length, 1);
  assert.deepEqual(normalizeTags([" #Ramen ", "ramen", "New   York", "#"]), ["ramen", "new york"]);
  const loaded = Object.keys(require.cache);
  assert.ok(loaded.some((file) => file.endsWith("/items/tags.ts")));
  assert.deepEqual(loaded.filter((file) => file.includes("/node_modules/zod/")), []);
});

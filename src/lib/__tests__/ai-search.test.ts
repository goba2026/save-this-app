import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../items/types";
import { formatItemForAi, pickItems } from "../search/library-context";

const item = (over: Partial<Item>): Item => ({
  id: "id", kind: "link", url: "https://x.test", originalText: null, title: "Title", description: null,
  summary: null, domain: "x.test", faviconUrl: null, imageUrl: null, type: "other", tags: [], metadata: {},
  notes: null, status: null, collectionIds: [],
  enrichedBy: "rules", favorite: false, createdAt: "2026-09-30T12:00:00.000Z", updatedAt: "2026-09-30T12:00:00.000Z",
  ...over,
});

test("library lines include the facts AI needs to match questions", () => {
  const line = formatItemForAi(
    item({
      type: "travel", title: "Hoshinoya Kyoto", summary: "Riverside ryokan.", tags: ["kyoto", "ryokan"],
      metadata: { city: "Kyoto", siteName: "ignored" }, favorite: true,
    }),
    3,
  );
  assert.equal(
    line,
    "[3] Travel | Hoshinoya Kyoto | Riverside ryokan. | tags: kyoto, ryokan | city: Kyoto | x.test | saved 2026-09-30 | ★ favorite",
  );
});

test("pickItems ignores made-up, duplicate and out-of-range numbers", () => {
  const items = [item({ id: "a" }), item({ id: "b" }), item({ id: "c" })];
  assert.deepEqual(pickItems(items, [2, 2, 0, 9, 1.5, 3]).map((i) => i.id), ["b", "c"]);
});

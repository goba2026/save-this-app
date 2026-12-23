import assert from "node:assert/strict";
import { test } from "node:test";
import { createDemoStore, type TextStorage } from "./store";

function fakeStorage(): TextStorage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

test("demo: starts with samples and filters them", () => {
  const store = createDemoStore(fakeStorage());
  const counts = store.counts();
  assert.equal(store.list().length, counts.all);
  assert.equal(store.list({ favorite: true }).length, counts.favorites);
  assert.ok(store.list({ type: "restaurant" }).every((i) => i.type === "restaurant"));
  assert.deepEqual(store.list({ q: "noodles" }).map((i) => i.title), ["Blue Lantern Noodles"]);
  assert.deepEqual(store.list({ q: "zzzz" }), []);
  for (const c of store.collections()) assert.equal(store.list({ collection: c.id }).length, c.count);
});

test("demo: saves links and notes with the built-in rules, and remembers them", () => {
  const storage = fakeStorage();
  const store = createDemoStore(storage);
  const { item } = store.save("https://www.youtube.com/watch?v=abc123&utm_source=x");
  assert.equal(item.type, "video");
  assert.equal(store.save("https://www.youtube.com/watch?v=abc123").duplicate, true);
  assert.equal(store.save("Buy a gift").item.type, "note");
  assert.equal(createDemoStore(storage).list().some((i) => i.id === item.id), true);
});

test("demo: a map link becomes a place on the map", () => {
  const { item } = createDemoStore(fakeStorage()).save("https://www.google.com/maps/place/Some+Park/@40.7276,-73.9853,17z");
  assert.equal(item.title, "Some Park");
  assert.equal(item.metadata.latitude, "40.7276");
});

test("demo: edits, lists, bulk actions and reset", () => {
  const store = createDemoStore(fakeStorage());
  const [first, second] = store.list();
  assert.equal(store.update(first.id, { title: "New name" }).title, "New name");
  const list = store.addCollection("Later");
  store.bulk({ action: "addToCollection", ids: [first.id, second.id], collectionId: list.id });
  assert.equal(store.collections().find((c) => c.id === list.id)?.count, 2);
  store.removeCollection(list.id);
  assert.equal(store.list().some((i) => i.collectionIds.includes(list.id)), false);
  const before = store.counts().all;
  store.bulk({ action: "delete", ids: [first.id] });
  assert.equal(store.counts().all, before - 1);
  store.reset();
  assert.equal(store.counts().all, before);
});

test("demo: works for the visit when the browser refuses to save", () => {
  const store = createDemoStore(null);
  const { item } = store.save("A thought");
  assert.equal(store.list()[0].id, item.id);
});

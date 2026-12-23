import assert from "node:assert/strict";
import { test } from "node:test";
import { enrichWithRules } from "../enrich/rules";
import { toCsv } from "../items/export";
import type { Item } from "../items/types";
import { emptyMetadata, type PageMetadata } from "../ingest/metadata";
import { cleanUrl, parseInput } from "../ingest/parse-input";
import { oEmbedEndpoint, parseMapsUrl, parseOEmbed } from "../ingest/special-sites";

test("cleanUrl strips tracking parameters but keeps meaningful ones", () => {
  assert.equal(
    cleanUrl("https://example.com/a?utm_source=x&id=7&fbclid=abc&igsh=zz"),
    "https://example.com/a?id=7",
  );
  assert.equal(cleanUrl("https://x.com/u/status/1?s=20&t=abc"), "https://x.com/u/status/1");
  assert.equal(cleanUrl("https://youtu.be/abc?si=share"), "https://youtu.be/abc");
  assert.equal(cleanUrl("https://shop.test/item?s=large"), "https://shop.test/item?s=large");
});

test("the same link with different tracking saves as the same URL", () => {
  const a = parseInput("https://www.instagram.com/p/XYZ/?igsh=123");
  const b = parseInput("https://www.instagram.com/p/XYZ/");
  assert.equal(a.kind === "link" && a.url, b.kind === "link" && b.url);
});

test("Google Maps links give the place name and coordinates", () => {
  const p = parseMapsUrl(
    "https://www.google.com/maps/place/Hanoi+House/@40.7276,-73.9853,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d40.7277!4d-73.9850",
  );
  assert.deepEqual(p, { name: "Hanoi House", lat: 40.7277, lng: -73.985, provider: "Google Maps" });
  assert.equal(parseMapsUrl("https://www.google.com/maps/search/?api=1&query=Atomix+NYC")?.name, "Atomix NYC");
  assert.equal(parseMapsUrl("https://www.google.com/search?q=pho"), null);
});

test("Apple Maps links give the place name and coordinates", () => {
  assert.deepEqual(parseMapsUrl("https://maps.apple.com/?q=Atomix&ll=40.7444,-73.9851"), {
    name: "Atomix", lat: 40.7444, lng: -73.9851, provider: "Apple Maps",
  });
});

test("oEmbed endpoints exist for supported sites only", () => {
  assert.match(oEmbedEndpoint("https://www.youtube.com/watch?v=abc")!, /youtube\.com\/oembed/);
  assert.match(oEmbedEndpoint("https://x.com/u/status/1")!, /publish\.twitter\.com/);
  assert.match(oEmbedEndpoint("https://www.tiktok.com/@a/video/1")!, /tiktok\.com\/oembed/);
  assert.equal(oEmbedEndpoint("https://example.com/"), null);
});

test("X embeds yield the post text and author", () => {
  const data = parseOEmbed({
    author_name: "Jane",
    html: '<blockquote class="twitter-tweet"><p lang="en">Best pho in NYC is <a href="#">@hanoihouse</a></p>&mdash; Jane</blockquote>',
  });
  assert.equal(data.authorName, "Jane");
  assert.equal(data.text, "Best pho in NYC is @hanoihouse");
});

const linkInput = (url: string, page: Partial<PageMetadata>) => ({
  kind: "link" as const, url, domain: new URL(url).hostname.replace(/^www\./, ""), userText: null,
  page: { ...emptyMetadata(), ...page },
});

test("restaurant and hotel words classify pages without structured data", () => {
  assert.equal(enrichWithRules(linkInput("https://joespizza.test/", { title: "Joe's Pizzeria", description: "Classic NY slices." })).type, "restaurant");
  assert.equal(enrichWithRules(linkInput("https://stay.test/", { title: "The Ludlow Hotel" })).type, "travel");
  // An article about restaurants is still an article.
  assert.equal(enrichWithRules(linkInput("https://blog.test/best-ramen", { title: "The best ramen restaurants", ogType: "article" })).type, "article");
});

test("map pins become places named after the place", () => {
  const e = enrichWithRules(linkInput("https://www.google.com/maps/place/Central+Park", {
    title: "Central Park", facts: { mapProvider: "Google Maps", latitude: "40.78", longitude: "-73.96" },
  }));
  assert.equal(e.type, "travel");
  assert.equal(e.title, "Central Park");
  assert.equal(e.metadata.latitude, "40.78");
  assert.ok(!e.tags.includes("google"));
  const r = enrichWithRules(linkInput("https://www.google.com/maps/place/Ippudo+Ramen", {
    title: "Ippudo Ramen", facts: { mapProvider: "Google Maps" },
  }));
  assert.equal(r.type, "restaurant");
});

test("CSV export escapes commas, quotes and formula-like cells", () => {
  const item = {
    id: "1", kind: "link", url: "https://x.test", originalText: null, title: 'Joe\'s "Best", pizza', description: null,
    summary: "=HYPERLINK(1)", domain: "x.test", faviconUrl: null, imageUrl: null, type: "restaurant", tags: ["pizza", "nyc"],
    metadata: {}, notes: null, status: "todo", collectionIds: ["c1"], enrichedBy: "rules", favorite: true,
    createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z",
  } satisfies Item;
  const [header, row] = toCsv([item], [{ id: "c1", name: "Date night", count: 1, shareToken: null }]).split("\r\n");
  assert.equal(header, "Title,Type,Status,Favorite,Link,Summary,Notes,Tags,Lists,Saved");
  assert.equal(row, '"Joe\'s ""Best"", pizza",Restaurant,Want to try,Yes,https://x.test,\'=HYPERLINK(1),,"pizza, nyc",Date night,2026-10-01');
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseBookmarksHtml,
  parseCsv,
  parseImportFile,
  parseLinksCsv,
  parsePlainLinks,
  parseSavedPlacesJson,
} from "../import/parse";
import { importEntrySchema } from "../import/schema";
import { itemCoordinates, mapsLink } from "../items/location";
import { bulkActionSchema } from "../items/types";

const SAFARI_EXPORT = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<Title>Bookmarks</Title>
<H1>Bookmarks</H1>
<DT><H3 FOLDED>Favorites</H3>
<DL><p>
    <DT><A HREF="https://news.ycombinator.com/">Hacker News</A>
</DL><p>
<DT><H3 FOLDED>NYC Food</H3>
<DL><p>
    <DT><A HREF="https://hanoihousenyc.com/">Hanoi House &amp; Bar</A>
    <DT><H3>Pizza</H3>
    <DL><p>
        <DT><A HREF="https://www.joespizzanyc.com/" ADD_DATE="1700000000">Joe&#39;s Pizza</A>
    </DL><p>
    <DT><A HREF="javascript:alert(1)">A bookmarklet</A>
</DL><p>
<DT><A HREF="https://example.com/loose">Loose link</A>
</DL><p>`;

test("browser bookmark exports keep titles and folders, skip generic folders and non-web links", () => {
  assert.deepEqual(parseBookmarksHtml(SAFARI_EXPORT), [
    { url: "https://news.ycombinator.com/", title: "Hacker News", folder: undefined },
    { url: "https://hanoihousenyc.com/", title: "Hanoi House & Bar", folder: "NYC Food" },
    { url: "https://www.joespizzanyc.com/", title: "Joe's Pizza", folder: "Pizza" },
    { url: "https://example.com/loose", title: "Loose link", folder: undefined },
  ]);
});

test("CSV reader handles quotes, commas and line breaks", () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi""\nthere"\r\n'), [["a", "b"], ["x, y", 'say "hi"\nthere']]);
});

test("Google Takeout saved lists become entries in a list named after the file", () => {
  const csv = "Title,Note,URL,Comment\nIppudo,,https://www.google.com/maps/place/Ippudo/data=!4m2,\nAtomix,Birthday,https://www.google.com/maps/place/Atomix,\n";
  const { format, entries } = parseImportFile("Want to go.csv", csv);
  assert.equal(format, "google-maps-csv");
  assert.deepEqual(entries[1], { url: "https://www.google.com/maps/place/Atomix", title: "Atomix", note: "Birthday", folder: "Want to go" });
  assert.deepEqual(parseLinksCsv("Name,Notes\nx,y"), []); // no URL column → nothing
});

test("Google Saved Places GeoJSON gives names, addresses and coordinates", () => {
  const entries = parseSavedPlacesJson({
    type: "FeatureCollection",
    features: [
      {
        geometry: { coordinates: [-73.9853, 40.7276], type: "Point" },
        properties: {
          "Google Maps URL": "http://maps.google.com/?cid=123",
          Location: { Address: "119 St Marks Pl, New York, NY", "Business Name": "Hanoi House" },
        },
      },
      { geometry: { coordinates: [0, 0] }, properties: { Title: "No location", "Google Maps URL": "http://maps.google.com/?cid=9" } },
    ],
  });
  assert.equal(entries[0].title, "Hanoi House");
  assert.equal(entries[0].latitude, 40.7276);
  assert.equal(entries[0].address, "119 St Marks Pl, New York, NY");
  assert.equal(entries[1].latitude, undefined);
});

test("a Save This backup restores items with their lists, notes and status", () => {
  const backup = JSON.stringify({
    collections: [{ id: "c1", name: "Date night", count: 1 }],
    items: [
      {
        kind: "link", url: "https://hanoihousenyc.com/", title: "Hanoi House", type: "restaurant", tags: ["pho"],
        metadata: { cuisine: "Vietnamese" }, notes: "Bun cha", status: "loved", favorite: true,
        collectionIds: ["c1"], createdAt: "2026-01-02T00:00:00.000Z",
      },
      { kind: "note", url: null, title: "Try Atomix", originalText: "Try Atomix", type: "bogus", tags: [], metadata: {} },
    ],
  });
  const { format, entries } = parseImportFile("save-this-2026-10-02.json", backup);
  assert.equal(format, "save-this-backup");
  assert.equal(entries[0].restore?.status, "loved");
  assert.deepEqual(entries[0].restore?.lists, ["Date night"]);
  assert.equal(entries[1].restore?.kind, "note");
  assert.equal(entries[1].restore?.type, "other");
  // Every parsed entry is accepted by the server's validation.
  for (const e of entries) assert.equal(importEntrySchema.safeParse(e).success, true);
});

test("plain text: every web link, without duplicates or trailing punctuation", () => {
  assert.deepEqual(parsePlainLinks("see https://a.test/x. and https://a.test/x, plus http://b.test/"), [
    { url: "https://a.test/x" },
    { url: "http://b.test/" },
  ]);
  assert.equal(parseImportFile("notes.txt", "nothing here").entries.length, 0);
});

test("item coordinates and maps links", () => {
  assert.deepEqual(itemCoordinates({ latitude: "40.7", longitude: "-73.9" }), { lat: 40.7, lng: -73.9 });
  assert.equal(itemCoordinates({ latitude: "nope", longitude: "1" }), null);
  assert.equal(mapsLink({ title: "A & B", metadata: { latitude: "1", longitude: "2" } }), "https://maps.apple.com/?ll=1,2&q=A%20%26%20B");
});

test("bulk actions are validated", () => {
  assert.equal(bulkActionSchema.safeParse({ action: "status", ids: ["a"], status: "todo" }).success, true);
  assert.equal(bulkActionSchema.safeParse({ action: "status", ids: [], status: "todo" }).success, false);
  assert.equal(bulkActionSchema.safeParse({ action: "explode", ids: ["a"] }).success, false);
});

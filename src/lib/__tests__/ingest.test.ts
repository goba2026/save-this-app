import assert from "node:assert/strict";
import { test } from "node:test";
import { parseInput } from "../ingest/parse-input";
import { emptyMetadata, parseHtmlMetadata } from "../ingest/metadata";
import { cleanPageTitle, enrichWithRules } from "../enrich/rules";
import { searchTerms } from "../search/keywords";

const RESTAURANT_HTML = `<!doctype html><html><head>
<title>Hanoi House | Vietnamese Restaurant in the East Village</title>
<meta name="description" content="Northern Vietnamese cooking, pho and bun cha in the East Village.">
<meta property="og:site_name" content="Hanoi House">
<link rel="icon" href="/static/icon.png">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Restaurant","name":"Hanoi House",
"servesCuisine":["Vietnamese"],"priceRange":"$$","address":{"@type":"PostalAddress","streetAddress":"119 St Marks Pl","addressLocality":"New York","addressRegion":"NY"}}</script>
</head><body><main><h1>Hanoi House</h1><p>Pho, bun cha and more.</p></main></body></html>`;

test("parseInput: full URL is a link", () => {
  const r = parseInput("https://www.hanoihousenyc.com/menu");
  assert.equal(r.kind, "link");
  assert.equal(r.kind === "link" && r.domain, "hanoihousenyc.com");
});

test("parseInput: bare domain is a link", () => {
  const r = parseInput("nytimes.com/2024/01/01/food/pho.html");
  assert.equal(r.kind, "link");
  assert.equal(r.kind === "link" && r.url, "https://nytimes.com/2024/01/01/food/pho.html");
});

test("parseInput: URL with a comment keeps the comment", () => {
  const r = parseInput("Must try this place https://example.com/x, looks great");
  assert.equal(r.kind, "link");
  assert.equal(r.kind === "link" && r.url, "https://example.com/x");
  assert.equal(r.kind === "link" && r.extraText, "Must try this place looks great");
});

test("parseInput: plain text is a note", () => {
  const r = parseInput("Try Atomix for dinner when we have a special occasion");
  assert.equal(r.kind, "note");
});

test("parseInput: sentence ending with a period is still a note", () => {
  assert.equal(parseInput("call mom.").kind, "note");
  assert.equal(parseInput("e.g.").kind, "note");
});

test("parseHtmlMetadata extracts title, description, favicon and JSON-LD facts", () => {
  const m = parseHtmlMetadata(RESTAURANT_HTML, "https://www.hanoihousenyc.com/");
  assert.equal(m.title, "Hanoi House | Vietnamese Restaurant in the East Village");
  assert.match(m.description ?? "", /Northern Vietnamese/);
  assert.equal(m.faviconUrl, "https://www.hanoihousenyc.com/static/icon.png");
  assert.deepEqual(m.schemaTypes, ["Restaurant"]);
  assert.equal(m.facts.cuisine, "Vietnamese");
  assert.equal(m.facts.city, "New York");
});

test("rules: restaurant page is classified as restaurant with useful tags", () => {
  const page = parseHtmlMetadata(RESTAURANT_HTML, "https://www.hanoihousenyc.com/");
  const e = enrichWithRules({
    kind: "link", url: "https://www.hanoihousenyc.com/", domain: "hanoihousenyc.com", userText: null, page,
  });
  assert.equal(e.type, "restaurant");
  assert.ok(e.tags.includes("vietnamese"));
  assert.ok(e.tags.includes("new york"));
});

test("rules: known domains are classified without page data", () => {
  const cases = [
    ["https://www.youtube.com/watch?v=abc", "youtube.com", "video"],
    ["https://x.com/someone/status/1", "x.com", "social"],
    ["https://arxiv.org/abs/1706.03762", "arxiv.org", "research"],
    ["https://www.amazon.com/dp/B0000", "amazon.com", "product"],
  ] as const;
  for (const [url, domain, expected] of cases) {
    const e = enrichWithRules({ kind: "link", url, domain, userText: null, page: emptyMetadata() });
    assert.equal(e.type, expected, url);
    assert.ok(e.title.length > 0);
  }
});

test("rules: notes stay notes with a short title", () => {
  const e = enrichWithRules({
    kind: "note", url: null, domain: null, page: emptyMetadata(),
    userText: "Try Atomix for dinner when we have a special occasion",
  });
  assert.equal(e.type, "note");
  assert.equal(e.title, "Try Atomix for dinner when we have a special occasion");
  assert.ok(e.tags.includes("restaurant"));
});

test("searchTerms drops filler words and plurals", () => {
  assert.deepEqual(searchTerms("What were the Vietnamese restaurants I saved?"), ["vietnamese", "restaurant"]);
  assert.deepEqual(searchTerms("OLED monitors"), ["oled", "monitor"]);
  assert.deepEqual(searchTerms("glass"), ["glass"]);
});

test("cleanPageTitle removes site names", () => {
  assert.equal(cleanPageTitle("Why pho matters - The New Yorker", "The New Yorker", "newyorker.com", false), "Why pho matters");
  assert.equal(cleanPageTitle("Hanoi House | Vietnamese Restaurant in NYC", "Hanoi House", "hanoihousenyc.com", true), "Hanoi House");
  assert.equal(cleanPageTitle("GitHub - vercel/next.js: The React Framework", null, "github.com", false), "vercel/next.js: The React Framework");
  assert.equal(cleanPageTitle("Pho: A History", null, "example.com", false), "Pho: A History");
});

test("rules: unreadable pages get sensible titles", () => {
  const yt = enrichWithRules({ kind: "link", url: "https://www.youtube.com/watch?v=abc", domain: "youtube.com", userText: null, page: emptyMetadata() });
  assert.equal(yt.title, "Video on youtube.com");
  const slug = enrichWithRules({ kind: "link", url: "https://blog.test/posts/best-oled-monitors-2026", domain: "blog.test", userText: null, page: emptyMetadata() });
  assert.equal(slug.title, "Best oled monitors 2026");
});

test("parseHtmlMetadata copes with extremely nested pages", () => {
  const html = `<title>Deep</title>${"<div>".repeat(20_000)}hello`;
  const m = parseHtmlMetadata(html, "https://example.com/");
  assert.equal(m.title, "Deep");
  assert.equal(m.textSample, "hello");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { aiResultSchema, toEnrichment } from "../enrich/ai";
import { emptyMetadata } from "../ingest/metadata";

const linkInput = { kind: "link" as const, url: "https://x.test", domain: "x.test", userText: null, page: emptyMetadata() };

test("AI results are validated: unknown types are rejected", () => {
  const bad = aiResultSchema.safeParse({ type: "Restaurant!", title: "x", summary: "", tags: [], location: null, details: [] });
  assert.equal(bad.success, false);
});

test("AI results are cleaned before storing", () => {
  const e = toEnrichment(
    {
      type: "restaurant",
      title: "  Hanoi House  ",
      summary: "Vietnamese restaurant in New York known for pho.",
      tags: ["Vietnamese", "#Pho", "vietnamese", " NYC "],
      location: "East Village, New York, NY",
      details: [{ key: "cuisine", value: "Vietnamese" }, { key: "", value: "dropped" }],
    },
    linkInput,
  );
  assert.equal(e.title, "Hanoi House");
  assert.deepEqual(e.tags, ["vietnamese", "pho", "nyc"]);
  assert.deepEqual(e.metadata, { cuisine: "Vietnamese", location: "East Village, New York, NY" });
});

test("notes stay notes even if AI suggests another type", () => {
  const e = toEnrichment(
    { type: "restaurant", title: "Atomix", summary: "", tags: [], location: null, details: [] },
    { ...linkInput, kind: "note" },
  );
  assert.equal(e.type, "note");
  assert.equal(e.summary, null);
});

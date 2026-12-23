import type { ItemType } from "@/lib/item-types";
import type { PageMetadata } from "@/lib/ingest/metadata";

/** Everything we know about a saved thing before classifying it. */
export interface EnrichmentInput {
  kind: "link" | "note";
  url: string | null;
  domain: string | null;
  /** The note text, or any text the user typed alongside a link. */
  userText: string | null;
  page: PageMetadata;
}

/** What an enricher decides about an item. */
export interface Enrichment {
  type: ItemType;
  title: string;
  summary: string | null;
  tags: string[];
  metadata: Record<string, unknown>;
}

export interface Enricher {
  name: "ai" | "rules";
  enrich(input: EnrichmentInput): Promise<Enrichment>;
}

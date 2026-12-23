import "server-only";
import { isAiConfigured } from "@/lib/anthropic";
import { aiEnricher } from "./ai";
import { enrichWithRules } from "./rules";
import type { Enrichment, EnrichmentInput } from "./types";

export type { Enrichment, EnrichmentInput } from "./types";

/**
 * Classifies an item. Uses AI when an API key is configured, and always falls
 * back to the rule-based enricher so saving never depends on AI working.
 */
export async function enrich(
  input: EnrichmentInput,
): Promise<{ enrichment: Enrichment; source: "ai" | "rules" }> {
  const rules = enrichWithRules(input);
  if (!isAiConfigured()) return { enrichment: rules, source: "rules" };

  try {
    const ai = await aiEnricher.enrich(input);
    return {
      enrichment: {
        ...ai,
        // Keep facts scraped from the page (e.g. address) alongside AI-extracted ones.
        metadata: { ...rules.metadata, ...ai.metadata },
      },
      source: "ai",
    };
  } catch (error) {
    console.warn("[enrich] AI classification failed, using rules instead:", error);
    return { enrichment: rules, source: "rules" };
  }
}

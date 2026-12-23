import "server-only";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { AI_MODEL, anthropic } from "@/lib/anthropic";
import { ITEM_TYPES, ITEM_TYPE_IDS } from "@/lib/item-types";
import { normalizeTags } from "@/lib/items/types";
import type { Enricher, Enrichment, EnrichmentInput } from "./types";

// The exact JSON shape we ask Claude to return.
export const aiResultSchema = z.object({
  type: z.enum(ITEM_TYPE_IDS),
  title: z.string(),
  summary: z.string(),
  tags: z.array(z.string()),
  location: z.string().nullable(),
  details: z.array(z.object({ key: z.string(), value: z.string() })),
});
export type AiResult = z.infer<typeof aiResultSchema>;

const SYSTEM_PROMPT = `You organize items saved to a personal "second brain" library so they are easy to find later with search.

Given information about a saved link or note, return:
- type: one of ${ITEM_TYPES.map((t) => `"${t.id}"`).join(", ")}.
  restaurant = restaurants, cafes, bars and food spots. travel = hotels, destinations, attractions, trips.
  product = something you can buy. research = papers, studies, reference material. social = posts on social networks.
  article = news, essays, blog posts. video = videos. website = a site or tool as a whole. note = the user's own thought.
  other = none of the above.
- title: the clean name of the thing (e.g. "Hanoi House", not "Hanoi House | Vietnamese Restaurant in NYC - Menu"). Max ~80 characters.
- summary: one or two plain sentences, max ~200 characters, saying what it is and why it might matter. No marketing language.
- tags: 3-7 short lowercase tags a person would search for: category, cuisine/topic, neighborhood/city, notable specifics. No hashtags.
- location: the most specific useful place (e.g. "East Village, New York, NY"), or null if not a physical place.
- details: key facts useful later, as {key, value} pairs, e.g. cuisine, price range, brand, price, author, duration. Empty list if none.

Only use facts supported by the input or common, well-established knowledge about a clearly identified entity. Never invent details.`;

function describeInput(input: EnrichmentInput): string {
  const { page } = input;
  const lines: string[] = [`Kind: ${input.kind}`];
  if (input.url) lines.push(`URL: ${input.url}`);
  if (input.domain) lines.push(`Domain: ${input.domain}`);
  if (input.userText) lines.push(`${input.kind === "note" ? "Note text" : "User's comment"}: ${input.userText}`);
  if (page.title) lines.push(`Page title: ${page.title}`);
  if (page.siteName) lines.push(`Site name: ${page.siteName}`);
  if (page.description) lines.push(`Page description: ${page.description}`);
  if (page.ogType) lines.push(`og:type: ${page.ogType}`);
  if (page.schemaTypes.length) lines.push(`schema.org types: ${page.schemaTypes.join(", ")}`);
  if (Object.keys(page.facts).length) lines.push(`Structured data: ${JSON.stringify(page.facts)}`);
  if (page.keywords.length) lines.push(`Keywords: ${page.keywords.join(", ")}`);
  if (page.textSample) lines.push(`Page text excerpt:\n${page.textSample}`);
  if (input.kind === "link" && !page.title && !page.description) {
    lines.push("(The page could not be fetched; infer what you can from the URL.)");
  }
  return lines.join("\n");
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Cleans a validated AI result into an Enrichment that is safe to store. */
export function toEnrichment(result: AiResult, input: EnrichmentInput): Enrichment {
  const details: Record<string, string> = {};
  for (const { key, value } of result.details.slice(0, 10)) {
    const k = key.trim().slice(0, 40);
    const v = value.trim().slice(0, 200);
    if (k && v) details[k] = v;
  }
  if (result.location?.trim()) details.location = clip(result.location, 150);

  return {
    // The user's own notes always stay notes; AI still adds tags and a title.
    type: input.kind === "note" ? "note" : result.type,
    title: clip(result.title, 120) || "Untitled",
    summary: clip(result.summary, 300) || null,
    tags: normalizeTags(result.tags).slice(0, 8),
    metadata: details,
  };
}

export const aiEnricher: Enricher = {
  name: "ai",
  async enrich(input) {
    const response = await anthropic().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 4096,
      output_config: { effort: "low", format: betaZodOutputFormat(aiResultSchema) },
      // If the main model declines, let the API retry on a fallback model automatically.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: describeInput(input) }],
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) {
      throw new Error(`AI returned no usable result (stop_reason: ${response.stop_reason})`);
    }
    // parse() has already validated the JSON against aiResultSchema.
    return toEnrichment(response.parsed_output, input);
  },
};

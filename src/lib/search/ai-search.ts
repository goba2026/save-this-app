import "server-only";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { AI_MODEL, anthropic } from "@/lib/anthropic";
import { listItems } from "@/lib/items/repository";
import type { Item, ItemFilters } from "@/lib/items/types";
import { formatLibraryForAi, pickItems } from "./library-context";

// Enough for a large personal library while keeping each search fast and affordable.
const MAX_ITEMS_IN_CONTEXT = 2000;

const searchResultSchema = z.object({
  answer: z.string(),
  matches: z.array(z.number().int()),
});

const INSTRUCTIONS = `You are the search engine for a person's private library of saved links and notes ("second brain").
The library is listed below, one item per line, each starting with its number in [brackets].

When the person asks a question or describes what they're looking for:
- Find every item that genuinely matches. Use meaning and world knowledge, not just exact words:
  "downtown" Manhattan includes the East Village, Lower East Side, SoHo, Tribeca, etc.; "Japan" includes Kyoto, Tokyo, Osaka;
  "OLED monitors" matches a specific monitor model with an OLED panel; "near Gramercy" includes Flatiron, Union Square, Kips Bay, NoMad.
- Return the matching item numbers in "matches", best match first. Return an empty list if nothing fits — never pad with weak matches.
- Write "answer": one short, plain sentence summarizing what you found (e.g. "2 Vietnamese restaurants, both in the East Village."),
  or saying nothing matched. Don't list every title; the results are shown separately.`;

export interface AiSearchResult {
  answer: string;
  items: Item[];
}

export async function aiSearch(query: string, filters: Omit<ItemFilters, "q"> = {}): Promise<AiSearchResult> {
  // Oldest first, so new saves are appended and the cached part of the prompt stays the same.
  const library = (await listItems(filters, MAX_ITEMS_IN_CONTEXT)).reverse();
  if (library.length === 0) return { answer: "There's nothing to search yet.", items: [] };

  const response = await anthropic().beta.messages.parse({
    model: AI_MODEL,
    max_tokens: 4096,
    output_config: { effort: "low", format: betaZodOutputFormat(searchResultSchema) },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [
      { type: "text", text: INSTRUCTIONS },
      { type: "text", text: `<library>\n${formatLibraryForAi(library)}\n</library>`, cache_control: { type: "ephemeral" } },
    ],
    messages: [
      {
        role: "user",
        content: `Today is ${new Date().toISOString().slice(0, 10)}.\n\nSearch: ${query}`,
      },
    ],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error(`AI search returned no usable result (stop_reason: ${response.stop_reason})`);
  }
  const { answer, matches } = response.parsed_output;
  return { answer: answer.trim().slice(0, 300), items: pickItems(library, matches) };
}

import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Shared Claude settings for classification and search.
export const AI_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;

export function anthropic(): Anthropic {
  client ??= new Anthropic({ timeout: 25_000, maxRetries: 1 });
  return client;
}

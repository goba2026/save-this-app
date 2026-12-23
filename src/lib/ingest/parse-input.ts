export type ParsedInput =
  | { kind: "link"; url: string; domain: string; extraText: string | null }
  | { kind: "note"; text: string };

const URL_IN_TEXT = /\bhttps?:\/\/[^\s<>"'`]+/i;
// A bare domain like "nytimes.com/some/article" (no spaces, has a dot and a TLD).
const BARE_DOMAIN = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i;

export function domainOf(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

// Tracking parameters that don't change what the link points to.
const TRACKING_PARAMS = /^(utm_\w+|fbclid|gclid|dclid|msclkid|igsh|igshid|mc_cid|mc_eid|ref_src|ref_url|_hsenc|_hsmi|si)$/i;
const SHARE_PARAMS_BY_HOST: Record<string, RegExp> = {
  "x.com": /^(s|t)$/,
  "twitter.com": /^(s|t)$/,
};

/** Removes tracking junk so the same page saved twice is recognized as a duplicate. */
export function cleanUrl(input: string): string {
  const url = new URL(input);
  const host = url.hostname.replace(/^www\./, "");
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key) || SHARE_PARAMS_BY_HOST[host]?.test(key)) url.searchParams.delete(key);
  }
  if (url.hash === "#") url.hash = "";
  return url.toString();
}

function toUrl(candidate: string): string | null {
  try {
    const url = new URL(candidate.replace(/[),.;:!?\]]+$/, ""));
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return cleanUrl(url.toString());
  } catch {
    return null;
  }
}

/**
 * Decides whether the user saved a link or a note.
 * A URL mixed with other text is saved as a link, and the surrounding text is kept.
 */
export function parseInput(raw: string): ParsedInput {
  const text = raw.trim();

  if (!/\s/.test(text) && BARE_DOMAIN.test(text)) {
    const url = toUrl(`https://${text}`);
    if (url) return { kind: "link", url, domain: domainOf(url), extraText: null };
  }

  const match = text.match(URL_IN_TEXT);
  const url = match ? toUrl(match[0]) : null;
  if (match && url) {
    const extraText = text.replace(match[0], " ").replace(/\s+/g, " ").trim();
    return { kind: "link", url, domain: domainOf(url), extraText: extraText || null };
  }

  return { kind: "note", text };
}

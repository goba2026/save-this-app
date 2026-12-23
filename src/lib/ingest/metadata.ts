import type { Document } from "domhandler";
import { attr, findAll, parseHtml, removeAll, textOf } from "./html";

export interface PageMetadata {
  /** Where the link ended up after redirects (e.g. short links). */
  finalUrl: string | null;
  title: string | null;
  description: string | null;
  siteName: string | null;
  faviconUrl: string | null;
  imageUrl: string | null;
  ogType: string | null;
  keywords: string[];
  /** schema.org types found in JSON-LD, e.g. ["Restaurant"] — a strong hint for classification. */
  schemaTypes: string[];
  /** Useful structured facts from JSON-LD (cuisine, address, price...). */
  facts: Record<string, string>;
  /** Readable text from the page, trimmed, for AI to classify. */
  textSample: string | null;
}

const FETCH_TIMEOUT_MS = 8000;
const MAX_HTML_BYTES = 1_500_000;

export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

export function emptyMetadata(): PageMetadata {
  return {
    finalUrl: null,
    title: null,
    description: null,
    siteName: null,
    faviconUrl: null,
    imageUrl: null,
    ogType: null,
    keywords: [],
    schemaTypes: [],
    facts: {},
    textSample: null,
  };
}

/** Fetches a page and extracts its metadata. Never throws — returns what it could get. */
export async function fetchMetadata(url: string, userAgent = BROWSER_USER_AGENT): Promise<PageMetadata> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": userAgent,
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    const finalUrl = res.url || url;
    const contentType = res.headers.get("content-type") ?? "";
    if (!res.ok || !contentType.includes("html")) {
      return { ...emptyMetadata(), finalUrl, faviconUrl: defaultFavicon(finalUrl) };
    }
    const html = await readLimited(res, MAX_HTML_BYTES);
    return parseHtmlMetadata(html, finalUrl);
  } catch {
    return { ...emptyMetadata(), faviconUrl: defaultFavicon(url) };
  }
}

async function readLimited(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function defaultFavicon(pageUrl: string): string | null {
  try {
    return new URL("/favicon.ico", pageUrl).toString();
  } catch {
    return null;
  }
}

function clean(value: string | undefined | null, max = 500): string | null {
  if (!value) return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function absolute(href: string | undefined, base: string): string | null {
  if (!href) return null;
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

export function parseHtmlMetadata(html: string, pageUrl: string): PageMetadata {
  const doc = parseHtml(html);
  const meta = (...keys: string[]) => {
    for (const key of keys) {
      const value = attr(doc, `meta[property="${key}"], meta[name="${key}"]`, "content");
      if (value?.trim()) return value;
    }
    return undefined;
  };

  const { schemaTypes, facts } = parseJsonLd(doc);

  const iconHref =
    attr(doc, 'link[rel="icon"][sizes="32x32"]', "href") ??
    attr(doc, 'link[rel="icon"]', "href") ??
    attr(doc, 'link[rel="shortcut icon"]', "href") ??
    attr(doc, 'link[rel="apple-touch-icon"]', "href");

  removeAll(doc, "script, style, noscript, svg, nav, footer, header");
  const text = (selector: string) => textOf(findAll(doc, selector));
  const bodyText = clean(text("main") || text("article") || text("body"), 3000);

  return {
    finalUrl: pageUrl,
    title: clean(meta("og:title", "twitter:title") ?? textOf(findAll(doc, "title").slice(0, 1)), 300),
    description: clean(meta("og:description", "twitter:description", "description"), 600),
    siteName: clean(meta("og:site_name", "application-name"), 100),
    faviconUrl: absolute(iconHref, pageUrl) ?? defaultFavicon(pageUrl),
    imageUrl: absolute(meta("og:image", "twitter:image"), pageUrl),
    ogType: clean(meta("og:type"), 50)?.toLowerCase() ?? null,
    keywords: (meta("keywords") ?? "")
      .split(",")
      .map((k) => k.trim())
      .filter((k) => k && k.length <= 30)
      .slice(0, 8),
    schemaTypes,
    facts,
    textSample: bodyText,
  };
}

type JsonLdNode = Record<string, unknown>;

function parseJsonLd(doc: Document) {
  const schemaTypes = new Set<string>();
  const facts: Record<string, string> = {};

  const visit = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    const obj = node as JsonLdNode;
    if (obj["@graph"]) visit(obj["@graph"]);

    const types = ([] as unknown[]).concat(obj["@type"] ?? []);
    for (const t of types) if (typeof t === "string") schemaTypes.add(t);

    const cuisine = obj.servesCuisine;
    if (cuisine && !facts.cuisine) {
      facts.cuisine = ([] as unknown[]).concat(cuisine).filter((c) => typeof c === "string").join(", ");
    }
    if (typeof obj.priceRange === "string" && !facts.priceRange) facts.priceRange = obj.priceRange;
    const address = obj.address as JsonLdNode | string | undefined;
    if (address && !facts.address) {
      facts.address =
        typeof address === "string"
          ? address
          : [address.streetAddress, address.addressLocality, address.addressRegion, address.addressCountry]
              .filter((p) => typeof p === "string")
              .join(", ");
      if (typeof address === "object" && typeof address.addressLocality === "string") {
        facts.city = address.addressLocality;
      }
    }
    const brand = obj.brand as JsonLdNode | string | undefined;
    if (brand && !facts.brand) {
      const name = typeof brand === "string" ? brand : brand.name;
      if (typeof name === "string") facts.brand = name;
    }
    const offers = ([] as unknown[]).concat(obj.offers ?? [])[0] as JsonLdNode | undefined;
    if (offers && !facts.price && (typeof offers.price === "string" || typeof offers.price === "number")) {
      facts.price = `${offers.price}${typeof offers.priceCurrency === "string" ? ` ${offers.priceCurrency}` : ""}`;
    }
  };

  for (const el of findAll(doc, 'script[type="application/ld+json"]')) {
    try {
      visit(JSON.parse(textOf([el])));
    } catch {
      // Ignore malformed JSON-LD — it's common on the web.
    }
  }

  for (const key of Object.keys(facts)) if (!facts[key]) delete facts[key];
  return { schemaTypes: [...schemaTypes], facts };
}

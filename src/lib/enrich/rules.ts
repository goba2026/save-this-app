import { getItemTypeLabel, type ItemType } from "@/lib/item-types";
import { normalizeTags } from "@/lib/items/types";
import type { Enricher, Enrichment, EnrichmentInput } from "./types";

// Known sites → type. Matched against the end of the domain, so "m.youtube.com" matches "youtube.com".
const DOMAIN_TYPES: Record<string, ItemType> = {
  "youtube.com": "video", "youtu.be": "video", "vimeo.com": "video", "tiktok.com": "video",
  "twitch.tv": "video", "loom.com": "video",
  "twitter.com": "social", "x.com": "social", "instagram.com": "social", "threads.net": "social",
  "bsky.app": "social", "facebook.com": "social", "linkedin.com": "social", "reddit.com": "social",
  "mastodon.social": "social",
  "arxiv.org": "research", "scholar.google.com": "research", "nature.com": "research",
  "sciencedirect.com": "research", "pubmed.ncbi.nlm.nih.gov": "research", "ncbi.nlm.nih.gov": "research",
  "researchgate.net": "research", "ssrn.com": "research", "jstor.org": "research", "biorxiv.org": "research",
  "amazon.com": "product", "amazon.co.uk": "product", "ebay.com": "product", "etsy.com": "product",
  "bestbuy.com": "product", "target.com": "product", "walmart.com": "product", "bhphotovideo.com": "product",
  "resy.com": "restaurant", "opentable.com": "restaurant", "exploretock.com": "restaurant",
  "theinfatuation.com": "restaurant", "eater.com": "restaurant",
  "booking.com": "travel", "airbnb.com": "travel", "hotels.com": "travel", "expedia.com": "travel",
  "tripadvisor.com": "travel", "marriott.com": "travel", "hilton.com": "travel", "hyatt.com": "travel",
  "kayak.com": "travel", "google.com/travel": "travel",
  "medium.com": "article", "substack.com": "article", "nytimes.com": "article", "theatlantic.com": "article",
  "newyorker.com": "article", "wsj.com": "article", "bloomberg.com": "article", "theverge.com": "article",
  "wired.com": "article", "bbc.com": "article", "bbc.co.uk": "article", "theguardian.com": "article",
  "washingtonpost.com": "article", "economist.com": "article", "ft.com": "article",
  "wikipedia.org": "research",
};

// schema.org JSON-LD types → our types.
const SCHEMA_TYPES: Record<string, ItemType> = {
  Restaurant: "restaurant", FoodEstablishment: "restaurant", CafeOrCoffeeShop: "restaurant",
  BarOrPub: "restaurant", Bakery: "restaurant", Winery: "restaurant",
  Product: "product", ProductGroup: "product", Offer: "product",
  Hotel: "travel", LodgingBusiness: "travel", Resort: "travel", BedAndBreakfast: "travel",
  TouristAttraction: "travel", TouristDestination: "travel", Trip: "travel", LandmarksOrHistoricalBuildings: "travel",
  VideoObject: "video", Movie: "video", TVEpisode: "video",
  ScholarlyArticle: "research", Dataset: "research", Thesis: "research",
  NewsArticle: "article", Article: "article", BlogPosting: "article", Report: "article",
  SocialMediaPosting: "social", DiscussionForumPosting: "social",
};

function typeFromDomain(url: string | null, domain: string | null): ItemType | null {
  if (!domain) return null;
  const path = url ? new URL(url).pathname : "";
  for (const [site, type] of Object.entries(DOMAIN_TYPES)) {
    const [siteDomain, sitePath] = site.split(/(?=\/)/);
    const domainMatches = domain === siteDomain || domain.endsWith(`.${siteDomain}`);
    if (domainMatches && (!sitePath || path.startsWith(sitePath))) return type;
  }
  return null;
}

// Used only when a page has no stronger signal (structured data, known site, article markup).
const RESTAURANT_WORDS =
  /\b(restaurants?|bistro|trattoria|osteria|brasserie|ramen|sushi|izakaya|taqueria|pizzeria|bakery|caf[eé]|coffee shop|wine bar|cocktail bar|steakhouse|omakase|tasting menu|brunch|eatery|diner)\b/i;
const STAY_WORDS = /\b(hotels?|resorts?|ryokan|hostel|inn|bed (?:and|&) breakfast|lodge|guesthouse)\b/i;

function typeFromWords(input: EnrichmentInput): ItemType | null {
  const { page } = input;
  const text = [page.title, page.description, page.siteName, page.facts.category].filter(Boolean).join(" ");
  if (RESTAURANT_WORDS.test(text)) return "restaurant";
  if (STAY_WORDS.test(text)) return "travel";
  return null;
}

/** Picks a type for a link, from the strongest signal to the weakest. */
function detectLinkType(input: EnrichmentInput): ItemType {
  const { page } = input;
  // 1. Specific structured data on the page (Restaurant, Product, Hotel...).
  const schema = page.schemaTypes.map((t) => SCHEMA_TYPES[t]).filter(Boolean);
  const specific = schema.find((t) => t !== "article");
  if (specific) return specific;

  const og = page.ogType ?? "";
  if (og.startsWith("video")) return "video";
  if (og === "product" || og.startsWith("product.")) return "product";
  if (og.startsWith("restaurant")) return "restaurant";

  // 2. Well-known sites.
  const fromDomain = typeFromDomain(input.url, input.domain);
  if (fromDomain) return fromDomain;

  // 3. Articles stay articles even if they mention restaurants or hotels.
  if (schema.includes("article") || og === "article") return "article";

  // 4. Keywords, then map pins (a saved place), then generic fallbacks.
  const fromWords = typeFromWords(input);
  if (fromWords) return fromWords;
  if (page.facts.mapProvider) return "travel";
  return isHomepage(input.url) || page.description ? "website" : "other";
}

function isHomepage(url: string | null): boolean {
  if (!url) return false;
  const { pathname, search } = new URL(url);
  return (pathname === "/" || pathname === "") && !search;
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function titleFromNote(text: string): string {
  const firstLine = text.split("\n").find((l) => l.trim())?.trim() ?? "Untitled note";
  return truncate(firstLine, 80);
}

/** Used when the page couldn't be read: "…/best-oled-monitors-2026" -> "Best oled monitors 2026". */
function titleFromUrl(url: string, domain: string | null, type: ItemType): string {
  const { pathname } = new URL(url);
  let slug = "";
  try {
    slug = decodeURIComponent(pathname.split("/").filter(Boolean).pop() ?? "");
  } catch {}
  slug = slug.replace(/\.[a-z0-9]+$/i, "");
  // Only trust slugs that look like several words, not IDs or words like "watch".
  if (/[a-z]/i.test(slug) && /[-_]/.test(slug) && slug.length >= 8) {
    const words = slug.replace(/[-_]+/g, " ").trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  if (!domain) return url;
  return isHomepage(url) || type === "website" || type === "other"
    ? domain
    : `${type === "social" ? "Post" : getItemTypeLabel(type)} on ${domain}`;
}

const TITLE_SEPARATOR = /\s+[|–—·•:-]\s+/;
const loose = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Removes site names from page titles:
 * "Why pho matters - The New Yorker" -> "Why pho matters"
 * "Hanoi House | Vietnamese Restaurant in NYC" (a restaurant's own site) -> "Hanoi House"
 */
export function cleanPageTitle(title: string, siteName: string | null, domain: string | null, preferName: boolean): string {
  const parts = title.split(TITLE_SEPARATOR).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return title;
  const site = [siteName, siteTag(domain)].filter(Boolean).map((s) => loose(s!));
  const isSite = (p: string) => site.some((s) => s && (loose(p) === s || loose(p).startsWith(s) && s.length > 4));

  if (preferName && isSite(parts[0])) return parts[0];
  if (isSite(parts.at(-1)!)) return parts.slice(0, -1).join(" - ");
  if (isSite(parts[0])) return parts.slice(1).join(" - ");
  return title;
}

function siteTag(domain: string | null): string | null {
  if (!domain) return null;
  const parts = domain.split(".");
  // "news.ycombinator.com" -> "ycombinator", "bbc.co.uk" -> "bbc"
  const main = parts.length > 2 && parts.at(-2)!.length <= 3 ? parts.at(-3) : parts.at(-2);
  return main ?? null;
}

// A few topic words worth promoting to tags when they appear in a note.
const NOTE_KEYWORDS: Record<string, string> = {
  dinner: "restaurant", lunch: "restaurant", brunch: "restaurant", restaurant: "restaurant",
  book: "books", read: "reading", movie: "movies", watch: "to watch", buy: "shopping",
  gift: "gift ideas", trip: "travel", flight: "travel", hotel: "travel", recipe: "recipes",
  idea: "ideas", podcast: "podcasts",
};

// For these, the business's own name is the most useful title.
const PLACE_TYPES = new Set<ItemType>(["restaurant", "travel", "website"]);

export function enrichWithRules(input: EnrichmentInput): Enrichment {
  const { page } = input;

  if (input.kind === "note") {
    const text = input.userText ?? "";
    const words = new Set(text.toLowerCase().match(/[a-z]+/g) ?? []);
    const tags = Object.entries(NOTE_KEYWORDS)
      .filter(([word]) => words.has(word))
      .map(([, tag]) => tag);
    return {
      type: "note",
      title: titleFromNote(text),
      summary: text.length > 160 ? truncate(text.replace(/\s+/g, " "), 200) : null,
      tags: normalizeTags(tags),
      metadata: {},
    };
  }

  const type = detectLinkType(input);
  const isPlace = PLACE_TYPES.has(type) || isHomepage(input.url) || Boolean(page.facts.mapProvider);

  const tags = normalizeTags(
    [
      page.facts.cuisine,
      page.facts.city,
      ...page.keywords.slice(0, 4),
      // A map link's site name ("google") isn't a useful tag.
      page.facts.mapProvider ? null : siteTag(input.domain),
    ].filter((t): t is string => Boolean(t)),
  ).slice(0, 6);

  return {
    type,
    title: page.title
      ? cleanPageTitle(page.title, page.siteName, input.domain, isPlace)
      : titleFromUrl(input.url!, input.domain, type),
    summary: page.description ? truncate(page.description, 240) : null,
    tags,
    metadata: { ...page.facts, ...(page.siteName ? { siteName: page.siteName } : {}) },
  };
}

export const rulesEnricher: Enricher = {
  name: "rules",
  enrich: async (input) => enrichWithRules(input),
};

import { findFirst, parseHtml, textOf } from "./html";

// Extra handling for sites that don't share good details with regular page fetching.

const OEMBED_TIMEOUT_MS = 6000;

export interface OEmbedData {
  title: string | null;
  authorName: string | null;
  providerName: string | null;
  thumbnailUrl: string | null;
  /** Post text, when the provider includes it (e.g. X). */
  text: string | null;
}

function hostMatches(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`);
}

/** The official "oEmbed" endpoint for a URL, if the site has a public one. */
export function oEmbedEndpoint(url: string): string | null {
  const host = new URL(url).hostname.toLowerCase();
  const encoded = encodeURIComponent(url);
  if (hostMatches(host, "youtube.com") || host === "youtu.be") {
    return `https://www.youtube.com/oembed?format=json&url=${encoded}`;
  }
  if (hostMatches(host, "vimeo.com")) return `https://vimeo.com/api/oembed.json?url=${encoded}`;
  if (hostMatches(host, "tiktok.com")) return `https://www.tiktok.com/oembed?url=${encoded}`;
  if (hostMatches(host, "twitter.com") || hostMatches(host, "x.com")) {
    return `https://publish.twitter.com/oembed?omit_script=true&url=${encoded}`;
  }
  if (hostMatches(host, "spotify.com")) return `https://open.spotify.com/oembed?url=${encoded}`;
  if (hostMatches(host, "reddit.com")) return `https://www.reddit.com/oembed?url=${encoded}`;
  return null;
}

export function parseOEmbed(json: Record<string, unknown>): OEmbedData {
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  let text: string | null = null;
  const html = str(json.html);
  if (html) {
    // X embeds put the post text in the first paragraph of a blockquote.
    const post = findFirst(parseHtml(html), "blockquote p");
    text = (post ? textOf([post]) : "").replace(/\s+/g, " ").trim() || null;
  }
  return {
    title: str(json.title),
    authorName: str(json.author_name),
    providerName: str(json.provider_name),
    thumbnailUrl: str(json.thumbnail_url),
    text,
  };
}

export async function fetchOEmbed(url: string): Promise<OEmbedData | null> {
  const endpoint = oEmbedEndpoint(url);
  if (!endpoint) return null;
  try {
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(OEMBED_TIMEOUT_MS) });
    if (!res.ok) return null;
    return parseOEmbed(await res.json());
  } catch {
    return null;
  }
}

export interface MapPlace {
  name: string | null;
  lat: number | null;
  lng: number | null;
  provider: "Google Maps" | "Apple Maps";
}

export function isMapsShortLink(url: string): boolean {
  const { hostname, pathname } = new URL(url);
  return hostname === "maps.app.goo.gl" || (hostname === "goo.gl" && pathname.startsWith("/maps"));
}

function coords(lat: string | undefined, lng: string | undefined) {
  const a = Number(lat);
  const b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180
    ? { lat: a, lng: b }
    : { lat: null, lng: null };
}

const decode = (s: string) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, " ")).trim();
  } catch {
    return s.replace(/\+/g, " ").trim();
  }
};

/** Reads the place name and coordinates out of a Google Maps or Apple Maps link. */
export function parseMapsUrl(url: string): MapPlace | null {
  const u = new URL(url);
  const host = u.hostname.toLowerCase();

  const isGoogleMaps =
    (/(^|\.)google\.[a-z.]+$/.test(host) && u.pathname.startsWith("/maps")) || host === "maps.google.com";
  if (isGoogleMaps) {
    // e.g. /maps/place/Hanoi+House/@40.7276,-73.9853,17z/...
    const name = u.pathname.match(/\/maps\/place\/([^/]+)/)?.[1];
    const at = u.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    // Precise pin coordinates are encoded as !3d<lat>!4d<lng> when present.
    const pin = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    const q = u.searchParams.get("q") ?? u.searchParams.get("query");
    const { lat, lng } = pin ? coords(pin[1], pin[2]) : coords(at?.[1], at?.[2]);
    const placeName = name ? decode(name) : q && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(q) ? decode(q) : null;
    return { name: placeName, lat, lng, provider: "Google Maps" };
  }

  if (host === "maps.apple.com") {
    const name = u.searchParams.get("q") ?? u.searchParams.get("name");
    const [lat, lng] = (u.searchParams.get("ll") ?? u.searchParams.get("coordinate") ?? "").split(",");
    return { name: name ? decode(name) : null, ...coords(lat, lng), provider: "Apple Maps" };
  }
  return null;
}
